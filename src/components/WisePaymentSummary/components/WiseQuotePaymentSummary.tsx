import ActivityIndicator from '@components/ActivityIndicator';
import type {LocaleContextProps} from '@components/LocaleContextProvider';
import getWisePaymentSummaryRows, {getAmountsWithoutQuote, WISE_PAYMENT_SUMMARY_ROW_COUNT} from '@components/WisePaymentSummary/utils/getWisePaymentSummaryRows';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import type {WiseQuoteError} from '@src/types/onyx/WiseQuote';

import React from 'react';
import {StyleSheet, View} from 'react-native';

import WisePaymentSummary from '..';
import WisePaymentSummaryNote from './WisePaymentSummaryNote';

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

/** Returns why Wise refused the quote, or undefined for a code this version of the app doesn't know */
function getWiseQuoteErrorMessage(
    {code, limit, limitCurrency, paymentCurrency}: WiseQuoteError,
    translate: LocaleContextProps['translate'],
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
): string | undefined {
    switch (code) {
        case CONST.WISE.QUOTE_ERROR_CODE.MAX_AMOUNT:
            return translate('iou.wisePaymentSummary.amountAboveWiseMaximum', {limit: convertToDisplayString(limit, limitCurrency)});
        case CONST.WISE.QUOTE_ERROR_CODE.MIN_AMOUNT:
            return limit === undefined
                ? translate('iou.wisePaymentSummary.amountTooSmallForWise')
                : translate('iou.wisePaymentSummary.amountBelowWiseMinimum', {limit: convertToDisplayString(limit, limitCurrency)});
        case CONST.WISE.QUOTE_ERROR_CODE.UNAVAILABLE:
            return translate('iou.wisePaymentSummary.paymentUnavailable', {currency: paymentCurrency});
        default:
            return undefined;
    }
}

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

    if (amounts || quoteErrors) {
        const shownAmounts = quoteErrors ? undefined : amounts;
        return (
            <WisePaymentSummary
                reportID={reportID}
                report={report}
                rows={shownAmounts ? getWisePaymentSummaryRows({report, amounts: shownAmounts, isPayingUnheldOnly, translate, convertToDisplayString}) : []}
                errors={quoteErrors}
            >
                {/* Wise requires telling the payer that a floating-rate route doesn't guarantee what the employee receives */}
                {!!shownAmounts?.isCreditedAmountEstimated && <WisePaymentSummaryNote>{translate('iou.wisePaymentSummary.floatingRateNote')}</WisePaymentSummaryNote>}
            </WisePaymentSummary>
        );
    }

    return (
        <View>
            <View
                style={styles.opacity0}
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
