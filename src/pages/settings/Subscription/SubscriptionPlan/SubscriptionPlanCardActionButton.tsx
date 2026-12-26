import Button from '@components/Button';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {upgradeToCorporate} from '@libs/actions/Policy/Policy';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import {getOwnedPaidPolicies, isPolicyAdmin} from '@libs/PolicyUtils';
import {isSubscriptionTypeOfInvoicing} from '@libs/SubscriptionUtils';

import Navigation from '@navigation/Navigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';

import {accountIDSelector} from '@selectors/Session';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import type {PersonalPolicyTypeExcludedProps} from './SubscriptionPlanCard';

type SubscriptionPlanCardActionButtonProps = {
    subscriptionPlan: PersonalPolicyTypeExcludedProps | null;

    /** Whether the plan card was rendered inside the comparison modal */
    isFromComparisonModal: boolean;

    isSelected: boolean;
    closeComparisonModal?: () => void;
};

function SubscriptionPlanCardActionButton({subscriptionPlan, isFromComparisonModal, isSelected, closeComparisonModal}: SubscriptionPlanCardActionButtonProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    const changePlan = async (planType: PersonalPolicyTypeExcludedProps) => {
        closeComparisonModal?.();

        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the Search snapshot redirection only applies inside a SearchScopeProvider, and this component is never rendered in one
        const [policies, account, privateSubscription, session] = await Onyx.multiGet([ONYXKEYS.COLLECTION.POLICY, ONYXKEYS.ACCOUNT, ONYXKEYS.NVP_PRIVATE_SUBSCRIPTION, ONYXKEYS.SESSION]);
        const currentUserAccountID = accountIDSelector(session) ?? CONST.DEFAULT_NUMBER_ID;
        const ownerPolicies = getOwnedPaidPolicies(policies, currentUserAccountID);

        // If user has no policies, return.
        if (!ownerPolicies.length) {
            return;
        }
        const policy = ownerPolicies.length === 1 ? ownerPolicies.at(0) : undefined;
        const canPerformUpgrade = !!policy && isPolicyAdmin(policy);
        if (
            (planType === CONST.POLICY.TYPE.TEAM && privateSubscription?.type === CONST.SUBSCRIPTION.TYPE.ANNUAL && !account?.canDowngrade) ||
            isSubscriptionTypeOfInvoicing(privateSubscription?.type)
        ) {
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.SUBSCRIPTION_DOWNGRADE_BLOCKED.path));
            return;
        }

        if (planType === CONST.POLICY.TYPE.TEAM) {
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_DOWNGRADE.getRoute(policy?.id)));
            return;
        }

        if (planType === CONST.POLICY.TYPE.CORPORATE) {
            if (canPerformUpgrade && !!policy?.id) {
                upgradeToCorporate(policy, undefined, privateSubscription?.type);
                closeComparisonModal?.();
                return;
            }
            Navigation.navigate(ROUTES.WORKSPACE_UPGRADE.getRoute(policy?.id, undefined, Navigation.getActiveRoute()));
        }
    };

    const currentPlanLabel = (
        <View style={[styles.button, styles.buttonContainer, styles.outlinedButton]}>
            <Text style={styles.textLabelSupporting}>{translate('subscription.yourPlan.thisIsYourCurrentPlan')}</Text>
        </View>
    );

    if (subscriptionPlan === CONST.POLICY.TYPE.TEAM) {
        if (isFromComparisonModal) {
            if (isSelected) {
                return currentPlanLabel;
            }
            return (
                <Button
                    onPress={() => changePlan(CONST.POLICY.TYPE.TEAM)}
                    sentryLabel={CONST.SENTRY_LABEL.SETTINGS_SUBSCRIPTION.PLAN_DOWNGRADE}
                >
                    <Button.Text>{translate('subscription.yourPlan.downgrade')}</Button.Text>
                </Button>
            );
        }
    }

    if (subscriptionPlan === CONST.POLICY.TYPE.CORPORATE) {
        if (isFromComparisonModal) {
            if (isSelected) {
                return currentPlanLabel;
            }
            return (
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.SETTINGS_SUBSCRIPTION.PLAN_UPGRADE}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    onPress={() => changePlan(CONST.POLICY.TYPE.CORPORATE)}
                >
                    <Button.Text>{translate('subscription.yourPlan.upgrade')}</Button.Text>
                </Button>
            );
        }
    }

    return undefined;
}

export default SubscriptionPlanCardActionButton;
