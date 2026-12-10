/**
 * Shows the final bill for a user's last paid workspace and charges it with PayAndDowngrade. Shared by the
 * Pay & downgrade screen of the workspace delete flow and the final bill screen of the Close account flow.
 */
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

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePrevious from '@hooks/usePrevious';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import {clearBillingReceiptDetailsErrors, payAndDowngrade} from '@src/libs/actions/Policy/Policy';
import ONYXKEYS from '@src/ONYXKEYS';
import type BillingReceiptDetails from '@src/types/onyx/BillingReceiptDetails';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import React, {useEffect} from 'react';
import {View} from 'react-native';

type BillingItem = {
    key: string;
    value: string;
    isTotal: boolean;
};

type PayFinalBillContentProps = WithRequiredSentryLabel & {
    testID: string;

    /** Title of the header and the pay button */
    title: string;

    /** Explains what paying the bill does to the user's subscription, shown under the breakdown */
    note: string;

    /** Goes back to the screen that opened this one */
    onBackButtonPress: () => void;

    /** Runs once the bill has been paid */
    onPaymentSuccess: () => void;
};

function getBillingItems(billingDetails: BillingReceiptDetails, totalLabel: string): BillingItem[] {
    const items = [...billingDetails.receiptsWithoutDiscount, ...billingDetails.discounts].map((item) => ({
        key: item.description,
        value: item.formattedAmount,
        isTotal: false,
    }));
    items.push({
        key: totalLabel,
        value: billingDetails.formattedSubtotal,
        isTotal: true,
    });
    return items;
}

/** The server's reason when it sent one, otherwise the fallback when the payment failed without one */
function getPaymentErrorMessage(billingDetails: BillingReceiptDetails | undefined, genericFailureMessage: string): string | undefined {
    if (billingDetails?.errors) {
        return billingDetails.errors;
    }
    return billingDetails?.hasPaymentFailed ? genericFailureMessage : undefined;
}

function PayFinalBillContent({testID, title, note, sentryLabel, onBackButtonPress, onPaymentSuccess}: PayFinalBillContentProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    const [billingDetails] = useOnyx(ONYXKEYS.BILLING_RECEIPT_DETAILS);
    const prevIsLoading = usePrevious(billingDetails?.isLoading);

    const errorMessage = getPaymentErrorMessage(billingDetails, translate('workspace.payAndDowngrade.genericFailureMessage'));
    const items = isEmptyObject(billingDetails) ? [] : getBillingItems(billingDetails, translate('common.total'));

    // PayAndDowngrade is a write request, so its result only reaches us through the loading flag in Onyx.
    useEffect(() => {
        if (billingDetails?.isLoading || !prevIsLoading || errorMessage) {
            return;
        }
        onPaymentSuccess();
    }, [billingDetails?.isLoading, prevIsLoading, errorMessage, onPaymentSuccess]);

    useEffect(() => {
        clearBillingReceiptDetailsErrors();
    }, []);

    return (
        <ScreenWrapper
            shouldShowOfflineIndicator
            testID={testID}
            offlineIndicatorStyle={styles.mtAuto}
        >
            <FullPageNotFoundView shouldShow={isEmptyObject(billingDetails)}>
                <HeaderWithBackButtonAndTitle
                    title={title}
                    onBackButtonPress={onBackButtonPress}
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
                        <Text style={[styles.textLabelSupportingNormal]}>{note}</Text>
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
                            sentryLabel={sentryLabel}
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

export default PayFinalBillContent;
