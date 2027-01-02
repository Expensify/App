import Badge from '@components/Badge';
import Button from '@components/Button';

import useHasOwnedPaidPolicy from '@hooks/useHasOwnedPaidPolicy';
import useHasServerReachedTrialStart from '@hooks/useHasServerReachedTrialStart';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePrivateSubscription from '@hooks/usePrivateSubscription';
import useStackedHeaderRowPadding from '@hooks/useStackedHeaderRowPadding';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import {getFreeTrialText} from '@libs/SubscriptionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

type FreeTrialProps = {
    badgeStyles?: StyleProp<ViewStyle>;
    pressable?: boolean;
    addSpacing?: boolean;
    success?: boolean;
    inARow?: boolean;
};

function FreeTrial({badgeStyles, pressable = false, addSpacing = false, success = true, inARow = false}: FreeTrialProps) {
    const styles = useThemeStyles();
    const hasOwnedPaidPolicy = useHasOwnedPaidPolicy();
    const hasServerReachedTrialStart = useHasServerReachedTrialStart();
    const [firstDayFreeTrial] = useOnyx(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL);
    const [lastDayFreeTrial] = useOnyx(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const privateSubscription = usePrivateSubscription();

    const {isOffline} = useNetwork();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Star']);
    const stackedRowBottomPadding = useStackedHeaderRowPadding();

    const freeTrialText =
        privateSubscription || isOffline
            ? getFreeTrialText(hasOwnedPaidPolicy, translate, introSelected, firstDayFreeTrial, lastDayFreeTrial, privateSubscription, hasServerReachedTrialStart)
            : undefined;

    if (!freeTrialText) {
        return null;
    }

    const freeTrial = pressable ? (
        <Button
            sentryLabel={CONST.SENTRY_LABEL.FREE_TRIAL.OPEN_SUBSCRIPTION}
            variant={success ? CONST.BUTTON_VARIANT.SUCCESS : undefined}
            contentContainerStyle={[styles.mw100]}
            onPress={() => Navigation.navigate(ROUTES.SETTINGS_SUBSCRIPTION.getRoute(Navigation.getActiveRoute()))}
        >
            <Button.Icon src={icons.Star} />
            <Button.Text>{freeTrialText}</Button.Text>
        </Button>
    ) : (
        <Badge
            success={success}
            isCondensed
            text={freeTrialText}
            badgeStyles={badgeStyles}
        />
    );

    return addSpacing ? <View style={inARow ? [stackedRowBottomPadding, styles.w50, styles.pl1] : [stackedRowBottomPadding, styles.ph5]}>{freeTrial}</View> : freeTrial;
}

export default FreeTrial;
