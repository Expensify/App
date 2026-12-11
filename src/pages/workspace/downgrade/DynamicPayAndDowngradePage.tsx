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

import CONST from '@src/CONST';
import {clearBillingReceiptDetailsErrors, payAndDowngrade} from '@src/libs/actions/Policy/Policy';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {BillingReceiptDetails} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

type BillingItem = {
    key: string;
    value: string;
    isTotal: boolean;
};

/** The server's reason when it sent one, otherwise the fallback when the payment failed without one */
function getPaymentErrorMessage(billingDetails: OnyxEntry<BillingReceiptDetails>, genericFailureMessage: string): string | undefined {
    if (billingDetails?.errors) {
        return billingDetails.errors;
    }
    return billingDetails?.hasPaymentFailed ? genericFailureMessage : undefined;
}

function DynamicPayAndDowngradePage() {
    const styles = useThemeStyles();
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.WORKSPACE_PAY_AND_DOWNGRADE.path);
    // Closing the account opens this page to pay the final bill first, so it continues to the validate code step after paying instead of closing the page.
    // The back path follows the focused URL and stops pointing at close account once the validate code page opens, so this is captured on mount.
    const [isClosingAccount] = useState(backPath === ROUTES.SETTINGS_CLOSE);

    const {translate} = useLocalize();
    const title = translate(isClosingAccount ? 'workspace.payAndDowngrade.payAndCloseAccount' : 'workspace.payAndDowngrade.title');

    const [billingDetails] = useOnyx(ONYXKEYS.BILLING_RECEIPT_DETAILS);
    const prevIsLoading = usePrevious(billingDetails?.isLoading);

    const errorMessage = getPaymentErrorMessage(billingDetails, translate('workspace.payAndDowngrade.genericFailureMessage'));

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
            Navigation.navigate(ROUTES.SETTINGS_CLOSE_ACCOUNT_CONFIRM_VALIDATE_CODE, {forceReplace: true});
            return;
        }
        Navigation.dismissModal();
    }, [billingDetails?.isLoading, prevIsLoading, errorMessage, isClosingAccount]);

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
