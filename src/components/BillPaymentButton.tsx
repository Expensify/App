/** Pays a bill from its report header. A bill has no parent chat, so it can't use SettlementButton. */
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';
import useVerifyAccountAndResume from '@hooks/useVerifyAccountAndResume';

import {clearBillPaymentError, payBill} from '@libs/actions/BillPay';
import type AdditionalPayOnyxData from '@libs/actions/IOU/types/AdditionalPayOnyxData';
import Navigation from '@libs/Navigation/Navigation';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {formatPaymentMethods} from '@libs/PaymentUtils';
import {getReimbursableTotal} from '@libs/ReportUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {BankAccountList, Report} from '@src/types/onyx';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';

import type {StyleProp, ViewStyle} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React from 'react';
import Onyx from 'react-native-onyx';

import type {DropdownOption} from './ButtonWithDropdownMenu/types';

import ButtonWithDropdownMenu from './ButtonWithDropdownMenu';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from './DelegateNoAccessModalProvider';
import {useLockedAccountActions, useLockedAccountState} from './LockedAccountModalProvider';
import OfflineWithFeedback from './OfflineWithFeedback';

type BillPaymentButtonProps = {
    /** The bill to pay */
    report: OnyxEntry<Report>;

    isDisabled?: boolean;

    /** Shows "Pay" instead of "Pay $amount", so the button fits inside a narrow Search row */
    shouldUseShortForm?: boolean;

    size?: ValueOf<typeof CONST.BUTTON_SIZE>;

    style?: StyleProp<ViewStyle>;

    /** Applied to both OfflineWithFeedback and ButtonWithDropdownMenu so the button fills its cell */
    wrapperStyle?: StyleProp<ViewStyle>;

    stayNormalOnDisable?: boolean;

    /** Extra Onyx updates for the payment, built when the user pays, such as the updates of the Search row that pays the bill */
    getAdditionalOnyxData?: () => AdditionalPayOnyxData;
};

/**
 * An ACH bill payment moves USD between US bank accounts from a verified business bank account. The Expensify Card
 * settlement account only settles card spend.
 */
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
                !bank.isExpensifyCardSettlementAccount &&
                !bank.accountData.isExpensifyCardSettlementAccount &&
                !!bank.methodID
            );
        }),
    );
}

function BillPaymentButton({report, isDisabled = false, shouldUseShortForm = false, size, style, wrapperStyle, stayNormalOnDisable, getAdditionalOnyxData}: BillPaymentButtonProps) {
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const styles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['Bank', 'CheckCircle']);
    const {convertToDisplayString, getCurrencyDecimals} = useCurrencyListActions();
    const delegateAccountID = useDelegateAccountID();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const policy = usePolicy(report?.policyID);
    const [payableBankAccounts] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST, {selector: payableBankAccountsSelector});
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {isUserValidated, verifyAccountAndResume} = useVerifyAccountAndResume((retry?: () => void | Promise<void>) => {
        retry?.();
    });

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

        // As with expense reports, members of a policy whose owner is past due can't pay.
        if (policy && shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountID)) {
            Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policy.id));
            return;
        }

        const payReport = () =>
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

        // Paying outside Expensify doesn't move money, so only bank payments need a validated account.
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

    return (
        <OfflineWithFeedback
            errors={report?.errorFields?.reimbursed}
            pendingAction={report?.pendingFields?.reimbursed}
            style={wrapperStyle}
            onClose={() => {
                if (!report?.reportID) {
                    return;
                }
                clearBillPaymentError(report.reportID);
            }}
        >
            <ButtonWithDropdownMenu
                customText={shouldUseShortForm ? translate('iou.pay') : translate('iou.settlePayment', convertToDisplayString(Math.abs(getReimbursableTotal(report)), report?.currency))}
                shouldUseShortForm={shouldUseShortForm}
                size={size}
                style={style}
                wrapperStyle={wrapperStyle}
                stayNormalOnDisable={stayNormalOnDisable}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                isSplitButton={false}
                shouldAlwaysShowDropdownMenu
                isDisabled={isDisabled || !!report?.pendingFields?.reimbursed}
                isLoading={!isOffline && !!report?.pendingFields?.reimbursed}
                sentryLabel={CONST.SENTRY_LABEL.REPORT.PAY_BILL_BUTTON}
                // shouldAlwaysShowDropdownMenu opens the menu on every press, so the button has no action of its own
                onPress={() => {}}
                options={options}
            />
        </OfflineWithFeedback>
    );
}

export default BillPaymentButton;
