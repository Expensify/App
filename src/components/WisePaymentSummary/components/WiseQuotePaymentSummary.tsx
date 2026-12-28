import ActivityIndicator from '@components/ActivityIndicator';
import Text from '@components/Text';
import TextLink from '@components/TextLink';
import getWisePaymentSummaryRows, {getAmountsWithoutQuote, WISE_PAYMENT_SUMMARY_ROW_COUNT} from '@components/WisePaymentSummary/utils/getWisePaymentSummaryRows';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import getWiseQuoteErrorMessage from '@libs/getWiseQuoteErrorMessage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type {Errors} from '@src/types/onyx/OnyxCommon';

import React from 'react';
import {StyleSheet, View} from 'react-native';

import WisePaymentSummary from '..';

type WiseQuotePaymentSummaryProps = {
    reportID: string | undefined;

    /** The report as Search loaded it. Bulk pay can pay a report that only Search results hold, and the quote merges into Onyx on top of it */
    searchReport?: Report;

    /** True when the admin chose to pay only the expenses that are not on hold */
    isPayingUnheldOnly: boolean;

    /** False when Wise pays the report without a quote, so the card shows its amounts with no fees */
    isQuoteRequired?: boolean;

    /** False when a parent shows one loader for several summaries */
    shouldShowLoadingIndicator?: boolean;
};

/** The payment summary filled from the report's Wise quote. While the quote loads, a loader covers an empty card as tall as a loaded card without tax */
function WiseQuotePaymentSummary({reportID, searchReport, isPayingUnheldOnly, isQuoteRequired = true, shouldShowLoadingIndicator = true}: WiseQuotePaymentSummaryProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const [onyxReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`);
    // The quote and its errors are read from Onyx only, since a refetch clears them there and the copy from Search would show the old ones under the loader
    const report = searchReport
        ? {...searchReport, ...onyxReport, wiseQuote: onyxReport?.wiseQuote, wiseQuoteError: onyxReport?.wiseQuoteError, errorFields: onyxReport?.errorFields}
        : onyxReport;

    if (!report) {
        return null;
    }

    let quoteErrors: Errors | undefined;
    if (isQuoteRequired) {
        const refusalMessage = report.wiseQuoteError && getWiseQuoteErrorMessage(report.wiseQuoteError, translate, convertToDisplayString);
        quoteErrors = refusalMessage ? {wiseQuoteError: refusalMessage} : (report.errorFields?.wiseQuote ?? undefined);
    }
    const amounts = isQuoteRequired ? report.wiseQuote : getAmountsWithoutQuote({report, isPayingUnheldOnly});
    const floatingRateCurrency = isQuoteRequired && !quoteErrors && report.wiseQuote?.isFloatingRate ? report.wiseQuote.paymentCurrency : undefined;
    const notices = isQuoteRequired && !quoteErrors ? (report.wiseQuote?.notices ?? []) : [];
    const learnMoreText = translate('common.learnMore');

    if (amounts || quoteErrors) {
        return (
            <WisePaymentSummary
                reportID={reportID}
                report={report}
                rows={amounts && !quoteErrors ? getWisePaymentSummaryRows({report, amounts, isPayingUnheldOnly, translate, convertToDisplayString}) : []}
                errors={quoteErrors}
            >
                {!!floatingRateCurrency && (
                    <Text
                        variant="micro"
                        style={styles.textSupporting}
                    >
                        {translate('iou.wisePaymentSummary.floatingRateNote', {currency: floatingRateCurrency})}
                    </Text>
                )}
                {notices.map((notice) => (
                    <Text
                        key={notice.text}
                        variant="micro"
                        style={styles.textSupporting}
                    >
                        {notice.text}
                        {!!notice.link && (
                            <>
                                {' '}
                                <TextLink
                                    href={notice.link}
                                    variant="micro"
                                    sentryLabel={CONST.SENTRY_LABEL.WISE_PAYMENT_SUMMARY.NOTICE_LINK}
                                >
                                    {learnMoreText}
                                </TextLink>
                            </>
                        )}
                    </Text>
                ))}
            </WisePaymentSummary>
        );
    }

    return (
        <View style={styles.flexGrow1}>
            <View
                style={[styles.flexGrow1, styles.opacity0]}
                aria-hidden
            >
                <WisePaymentSummary
                    reportID={reportID}
                    report={report}
                    rows={[]}
                    placeholderRowCount={WISE_PAYMENT_SUMMARY_ROW_COUNT}
                />
            </View>
            {shouldShowLoadingIndicator && (
                <View style={[StyleSheet.absoluteFill, styles.justifyContentCenter, styles.alignItemsCenter]}>
                    <ActivityIndicator />
                </View>
            )}
        </View>
    );
}

export default WiseQuotePaymentSummary;
