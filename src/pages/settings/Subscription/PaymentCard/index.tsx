import SubscriptionPaymentCardForm from '@components/AddPaymentCard/SubscriptionPaymentCardForm';
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import DelegateNoAccessWrapper from '@components/DelegateNoAccessWrapper';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useHasTeam2025Pricing from '@hooks/useHasTeam2025Pricing';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePreferredCurrency from '@hooks/usePreferredCurrency';
import usePrevious from '@hooks/usePrevious';
import usePrivateSubscription from '@hooks/usePrivateSubscription';
import useSubscriptionPlan from '@hooks/useSubscriptionPlan';
import useSubscriptionPrice from '@hooks/useSubscriptionPrice';
import useThemeStyles from '@hooks/useThemeStyles';

import {convertToShortDisplayString} from '@libs/CurrencyUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getCardForSubscriptionBilling} from '@libs/SubscriptionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';

import {useEffect, useState} from 'react';

function AddPaymentCard() {
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.ADD_PAYMENT_CARD.path);
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const privateSubscription = usePrivateSubscription();
    const [userBillingFundID] = useOnyx(ONYXKEYS.NVP_BILLING_FUND_ID);
    const [fundList] = useOnyx(ONYXKEYS.FUND_LIST);

    const subscriptionPlan = useSubscriptionPlan();
    const subscriptionPrice = useSubscriptionPrice();
    const preferredCurrency = usePreferredCurrency();
    const hasTeam2025Pricing = useHasTeam2025Pricing();
    // Keep the valid add-card flow visible when the new billing card reaches Onyx before this screen navigates back.
    const [hasSubmittedPaymentCard, setHasSubmittedPaymentCard] = useState(false);

    const isCollect = subscriptionPlan === CONST.POLICY.TYPE.TEAM;
    const isAnnual = privateSubscription?.type === CONST.SUBSCRIPTION.TYPE.ANNUAL;

    let billingCard;
    const userBillingCard = userBillingFundID ? fundList?.[`${userBillingFundID}`] : undefined;
    if (userBillingCard?.accountData) {
        billingCard = userBillingCard;
    } else {
        billingCard = getCardForSubscriptionBilling(fundList);
    }

    const isSaveTheWorldAddPaymentCardRoute = backPath === ROUTES.SETTINGS_SAVE_THE_WORLD;
    const shouldShowBlockingView = isSaveTheWorldAddPaymentCardRoute && !!billingCard;

    const subscriptionPricingInfo =
        hasTeam2025Pricing && isCollect
            ? translate('subscription.yourPlan.pricePerMemberPerMonth', convertToShortDisplayString(subscriptionPrice, preferredCurrency))
            : translate(
                  `subscription.yourPlan.${isCollect ? 'collect' : 'control'}.${isAnnual ? 'priceAnnual' : 'pricePayPerUse'}`,
                  convertToShortDisplayString(subscriptionPrice, preferredCurrency),
                  convertToShortDisplayString(subscriptionPrice * CONST.SUBSCRIPTION_PRICE_FACTOR, preferredCurrency),
              );

    const [formData] = useOnyx(ONYXKEYS.FORMS.ADD_PAYMENT_CARD_FORM);
    const prevFormDataSetupComplete = usePrevious(!!formData?.setupComplete);

    useEffect(() => {
        if (prevFormDataSetupComplete || !formData?.setupComplete) {
            return;
        }

        Navigation.goBack(backPath);
    }, [prevFormDataSetupComplete, formData?.setupComplete, backPath]);

    return (
        <ScreenWrapper testID="AddPaymentCard">
            <FullPageNotFoundView
                shouldShow={shouldShowBlockingView && !hasSubmittedPaymentCard}
                onBackButtonPress={() => Navigation.goBack(backPath)}
            >
                <DelegateNoAccessWrapper accessDeniedVariants={[CONST.DELEGATE.DENIED_ACCESS_VARIANTS.DELEGATE]}>
                    <HeaderWithBackButtonAndTitle
                        title={translate('subscription.paymentCard.addPaymentCard')}
                        onBackButtonPress={() => Navigation.goBack(backPath)}
                    />
                    <SubscriptionPaymentCardForm
                        headerText={translate('subscription.paymentCard.enterPaymentCardDetails')}
                        onSubmit={() => setHasSubmittedPaymentCard(true)}
                    >
                        <Text style={[styles.textMicroSupporting, styles.mt3, styles.textAlignCenter, styles.mr5, styles.ml5]}>{subscriptionPricingInfo}</Text>
                    </SubscriptionPaymentCardForm>
                </DelegateNoAccessWrapper>
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default AddPaymentCard;
