import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import FormHelpMessage from '@components/FormHelpMessage';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePrevious from '@hooks/usePrevious';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import {closeAccount} from '@userActions/User';

import CONST from '@src/CONST';
import {clearBillingReceiptDetailsErrors, payAndDowngrade} from '@src/libs/actions/Policy/Policy';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {isUserValidatedSelector} from '@selectors/Account';
import {reasonForLeavingSelector} from '@selectors/CloseAccountForm';
import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

type BillingItem = {
    key: string;
    value: string;
    isTotal: boolean;
};

function DynamicPayAndDowngradePage() {
    const styles = useThemeStyles();
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.WORKSPACE_PAY_AND_DOWNGRADE.path);
    // Closing the account opens this page to pay the final bill first, so it continues closing the account after paying instead of closing the page.
    // The back path follows the focused URL and stops pointing at close account once the validate code page opens, so this is captured on mount.
    const [isClosingAccount] = useState(backPath === ROUTES.SETTINGS_CLOSE);

    const {translate} = useLocalize();
    const title = translate(isClosingAccount ? 'workspace.payAndDowngrade.payAndCloseAccount' : 'workspace.payAndDowngrade.title');

    const [billingDetails] = useOnyx(ONYXKEYS.BILLING_RECEIPT_DETAILS);
    const [isUserValidated] = useOnyx(ONYXKEYS.ACCOUNT, {selector: isUserValidatedSelector});
    const [reasonForLeaving] = useOnyx(ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM_DRAFT, {selector: reasonForLeavingSelector});
    const prevIsLoading = usePrevious(billingDetails?.isLoading);

    const errorMessage = billingDetails?.errors ?? (billingDetails?.hasPaymentFailed ? translate('workspace.payAndDowngrade.genericFailureMessage') : undefined);

    let items: BillingItem[];
    if (isEmptyObject(billingDetails)) {
        items = [];
    } else {
        const results = [...billingDetails.receiptsWithoutDiscount, ...billingDetails.discounts].map((item) => {
            return {
                key: item.description,
                value: item.formattedAmount,
                isTotal: false,
            };
        });
        results.push({
            key: translate('common.total'),
            value: billingDetails.formattedSubtotal,
            isTotal: true,
        });
        items = results;
    }

    useEffect(() => {
        if (billingDetails?.isLoading || !prevIsLoading || errorMessage) {
            return;
        }
        if (isClosingAccount) {
            // An unvalidated account has no confirmed login to send a security code to, so it closes without one.
            // It goes back to the close account form first, which shows the close request's loading state and errors.
            if (isUserValidated === false) {
                Navigation.goBack(ROUTES.SETTINGS_CLOSE);

                // An empty reason means the close account form was never submitted, so its default contact method was never confirmed
                if (reasonForLeaving) {
                    closeAccount(reasonForLeaving, '');
                }
                return;
            }
            Navigation.navigate(ROUTES.SETTINGS_CLOSE_ACCOUNT_CONFIRM_VALIDATE_CODE, {forceReplace: true});
            return;
        }
        Navigation.dismissModal();
    }, [billingDetails?.isLoading, prevIsLoading, errorMessage, isClosingAccount, isUserValidated, reasonForLeaving]);

    useEffect(() => {
        clearBillingReceiptDetailsErrors();
    }, []);

    return (
        <ScreenWrapper
            shouldShowOfflineIndicator
            testID="DynamicPayAndDowngradePage"
            offlineIndicatorStyle={styles.mtAuto}
        >
            <FullPageNotFoundView shouldShow={isEmptyObject(billingDetails)}>
                <HeaderWithBackButtonAndTitle
                    title={title}
                    onBackButtonPress={() => Navigation.goBack(backPath)}
                />
                <FullPageOfflineBlockingView>
                    <ScrollView contentContainerStyle={[styles.flexGrow1, styles.ph5, styles.pt3]}>
                        <Text style={[styles.textHeadlineH1, styles.mb5]}>{translate('workspace.payAndDowngrade.headline')}</Text>
                        <View style={[styles.renderHTML]}>
                            <RenderHTML html={translate('workspace.payAndDowngrade.description1', billingDetails?.formattedSubtotal ?? '')} />
                        </View>
                        <Text style={[styles.mb5]}>{translate('workspace.payAndDowngrade.description2', billingDetails?.billingMonth ?? '')}</Text>

                        <View style={[styles.borderedContentCard, styles.ph5, styles.pv2, styles.mb5]}>
                            {items.map((item) => (
                                <View
                                    key={item.key}
                                    style={[styles.flexRow, styles.justifyContentBetween, styles.alignItemsCenter, styles.gap8, styles.pv3, !item.isTotal ? styles.borderBottom : undefined]}
                                >
                                    {!item.isTotal ? <RenderHTML html={item.key} /> : <Text style={styles.textBold}>{item.key}</Text>}
                                    <Text style={item.isTotal ? styles.textBold : undefined}>{item.value}</Text>
                                </View>
                            ))}
                        </View>
                        <Text style={[styles.textLabelSupportingNormal]}>{translate('workspace.payAndDowngrade.subscription')}</Text>
                    </ScrollView>
                    <FixedFooter style={[styles.mtAuto, styles.pt5]}>
                        {!!errorMessage && (
                            <View style={[styles.mb3]}>
                                <FormHelpMessage
                                    isError
                                    message={errorMessage}
                                />
                            </View>
                        )}
                        <Button
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DOWNGRADE.PAY_AND_DOWNGRADE}
                            size={CONST.BUTTON_SIZE.LARGE}
                            variant={CONST.BUTTON_VARIANT.DANGER}
                            onPress={payAndDowngrade}
                            isLoading={billingDetails?.isLoading}
                        >
                            <Button.KeyboardShortcut />
                            <Button.Text>{title}</Button.Text>
                        </Button>
                    </FixedFooter>
                </FullPageOfflineBlockingView>
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default DynamicPayAndDowngradePage;
