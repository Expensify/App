/**
 * Shows why reports were left out of an ABA file, with a link after each reason the admin can act on that opens its reports in Search.
 */
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import {getSkippedABAReportsMessages} from '@libs/PaymentUtils';
import {buildExpenseReportsSearchQuery} from '@libs/SearchQueryUtils';

import {close} from '@userActions/Modal';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {ExportDownload} from '@src/types/onyx';

import React from 'react';

import Text from './Text';
import TextLink from './TextLink';

type SkippedABAReportsMessagesProps = {
    /** Reports left out of the ABA file, keyed by why they were left out */
    skippedReportIDs: ExportDownload['skippedReportIDs'];
};

function SkippedABAReportsMessages({skippedReportIDs}: SkippedABAReportsMessagesProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    // The modal showing these messages would cover Search, so it closes before Search opens
    const viewReports = (reportIDs: string[]) => close(() => Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query: buildExpenseReportsSearchQuery(reportIDs)})));

    const viewReportsText = translate('bulkAction.viewFailedReports');

    return getSkippedABAReportsMessages(skippedReportIDs, translate).map(({message, reportIDs}) => (
        <Text
            key={message}
            style={styles.mb2}
        >
            {message}
            {!!reportIDs && (
                <>
                    {' '}
                    <TextLink
                        onPress={() => viewReports(reportIDs)}
                        sentryLabel={CONST.SENTRY_LABEL.SKIPPED_ABA_REPORTS_MESSAGES.VIEW_REPORTS}
                    >
                        {viewReportsText}
                    </TextLink>
                </>
            )}
        </Text>
    ));
}

export default SkippedABAReportsMessages;
