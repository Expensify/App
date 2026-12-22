/**
 * Returns the payment options for a bill and runs the bill payment flow when one is selected.
 */
import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';

import {payBill} from '@libs/actions/BillPay';
import type AdditionalPayOnyxData from '@libs/actions/IOU/types/AdditionalPayOnyxData';
import {isBillReport} from '@libs/BillUtils';
import Navigation from '@libs/Navigation/Navigation';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {formatPaymentMethods} from '@libs/PaymentUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {BankAccountList, Report} from '@src/types/onyx';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDelegateAccountID from './useDelegateAccountID';
import {useMemoizedLazyExpensifyIcons} from './useLazyAsset';
import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import usePolicy from './usePolicy';
import useThemeStyles from './useThemeStyles';
import useVerifyAccountAndResume from './useVerifyAccountAndResume';

type UseBillPaymentOptionsParams = {
    /** The report to build bill payment options for. Returns an empty list when the report is not a bill. */
    report: OnyxEntry<Report>;

    /** Extra Onyx updates for the payment, built when the user pays, such as the updates of the Search row that pays the bill */
    getAdditionalOnyxData?: () => AdditionalPayOnyxData;

    /** Called right after the bill payment starts */
    onPaymentComplete?: () => void;
};

/** An ACH bill payment moves USD between US bank accounts from a verified business bank account. */
function payableBankAccountsSelector(bankAccounts: OnyxEntry<BankAccountList>): BankAccountList {
    return Object.fromEntries(
        Object.entries(bankAccounts ?? {}).filter(([, bank]) => {
            // Legacy US accounts can omit the country, and some accounts store it only on bankCountry.
            const bankCountry = bank.accountData?.additionalData?.country || bank.bankCountry || CONST.COUNTRY.US;
            return (
                bank.accountData?.type === CONST.BANK_ACCOUNT.TYPE.BUSINESS &&
                bank.accountData.allowDebit &&
                bank.accountData.state === CONST.BANK_ACCOUNT.STATE.OPEN &&
                bank.accountData.riskChecked &&
                bank.bankCurrency === CONST.CURRENCY.USD &&
                bankCountry === CONST.COUNTRY.US &&
                !!bank.methodID
            );
        }),
    );
}

function useBillPaymentOptions({report, getAdditionalOnyxData, onPaymentComplete}: UseBillPaymentOptionsParams): Array<DropdownOption<string>> {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['Bank', 'CheckCircle']);
    const {getCurrencyDecimals} = useCurrencyListActions();
    const delegateAccountID = useDelegateAccountID();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const isBill = isBillReport(report);
    const policy = usePolicy(isBill ? report?.policyID : undefined);
    const [payableBankAccounts] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST, {selector: payableBankAccountsSelector});
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {isUserValidated, verifyAccountAndResume} = useVerifyAccountAndResume((retry?: () => void | Promise<void>) => {
        retry?.();
    });

    if (!isBill) {
        return [];
    }

    const pay = async (paymentMethod: PaymentMethodType, bankAccountID?: number) => {
        if (isAccountLocked) {
            showLockedAccountModal();
            return;
        }
        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
            return;
        }

        // Read these on press, because verification can resume the payment later from an effect.
        const [introSelected, rules, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed] = await Onyx.multiGet([
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.COLLECTION.RULE,
            ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
            ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
            ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
        ]);

        // As with expense reports, members of a policy whose owner is past due cannot pay.
        if (policy && shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountID)) {
            Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policy.id));
            return;
        }

        const payReport = () => {
            payBill({
                report,
                paymentMethodType: paymentMethod,
                bankAccountID,
                accountNumber: bankAccountID ? payableBankAccounts?.[bankAccountID]?.accountData?.accountNumber : undefined,
                getCurrencyDecimals,
                delegateAccountID,
                isTrackIntentUser: isTrackOnboardingChoice(introSelected?.choice),
                rules,
                additionalOnyxData: getAdditionalOnyxData?.(),
            });
            onPaymentComplete?.();
        };

        // Paying outside Expensify does not move money, so only bank payments need a validated account.
        if (!isUserValidated && paymentMethod !== CONST.IOU.PAYMENT_TYPE.ELSEWHERE) {
            verifyAccountAndResume(payReport);
            return;
        }

        payReport();
    };

    const markAsPaidOption: DropdownOption<string> = {
        text: translate('iou.payElsewhere', ''),
        value: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
        icon: icons.CheckCircle,
        sentryLabel: CONST.SENTRY_LABEL.BILL_PAYMENT_BUTTON.PAYMENT_MENU.MARK_AS_PAID,
        onSelected: () => pay(CONST.IOU.PAYMENT_TYPE.ELSEWHERE),
    };

    // ACH payments are only in USD, so bills in other currencies can only be marked as paid.
    const options = [markAsPaidOption];
    if (report?.currency === CONST.CURRENCY.USD) {
        const bankAccounts = formatPaymentMethods(payableBankAccounts ?? {}, {}, styles, translate);

        // Each business bank account pays by ACH, shown like the business bank accounts on expense reports. Without one,
        // the payer starts adding a business bank account to the bill's policy.
        const businessBankAccountOptions: Array<DropdownOption<string>> =
            bankAccounts.length > 0
                ? bankAccounts.map((bank) => ({
                      text: bank.title ?? '',
                      description: bank.description,
                      icon: typeof bank.icon === 'number' ? icons.Bank : bank.icon,
                      additionalIconStyles: typeof bank.icon === 'number' ? undefined : bank.iconStyles,
                      iconWidth: typeof bank.icon === 'number' ? undefined : bank.iconSize,
                      iconHeight: typeof bank.icon === 'number' ? undefined : bank.iconSize,
                      shouldIgnoreCompactStyle: true,
                      value: `${bank.methodID}`,
                      sentryLabel: CONST.SENTRY_LABEL.BILL_PAYMENT_BUTTON.PAYMENT_MENU.BANK_ACCOUNT,
                      onSelected: () => pay(CONST.IOU.PAYMENT_TYPE.VBBA, bank.methodID),
                  }))
                : [
                      {
                          text: translate('iou.settleBusiness'),
                          value: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
                          icon: icons.Bank,
                          sentryLabel: CONST.SENTRY_LABEL.BILL_PAYMENT_BUTTON.PAYMENT_MENU.ADD_BANK_ACCOUNT,
                          onSelected: () =>
                              Navigation.navigate(
                                  report?.policyID ? ROUTES.BANK_ACCOUNT_WITH_STEP_TO_OPEN.getRoute({policyID: report.policyID}) : ROUTES.SETTINGS_ADD_BANK_ACCOUNT.getRoute(),
                              ),
                      },
                  ];
        options.unshift(...businessBankAccountOptions);
    }

    return options;
}

export default useBillPaymentOptions;
