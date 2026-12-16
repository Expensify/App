import useBulkDuplicateReportAction from '@hooks/useBulkDuplicateReportAction';

import type {Report, Transaction} from '@src/types/onyx';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';

import type {OnyxCollection} from 'react-native-onyx';

import {useEffect} from 'react';

import type {SelectedReports} from './types';

type BulkDuplicateReportHandlerProps = {
    selectedReports: SelectedReports[];
    allReports: OnyxCollection<Report> | undefined;
    allTransactions: OnyxCollection<Transaction>;
    searchData: SearchResultDataType | undefined;
    onHandlerReady: (handler: () => void | Promise<void>) => void;
};

/**
 * Invisible component that builds the bulk duplicate report handler. It is mounted only while the
 * duplicate report option is visible, so the Onyx subscriptions in useBulkDuplicateReportAction exist only while that option is shown.
 */
function BulkDuplicateReportHandler({selectedReports, allReports, allTransactions, searchData, onHandlerReady}: BulkDuplicateReportHandlerProps) {
    const handleDuplicateReports = useBulkDuplicateReportAction({selectedReports, allReports, allTransactions, searchData});

    useEffect(() => {
        onHandlerReady(handleDuplicateReports);
    }, [handleDuplicateReports, onHandlerReady]);

    return null;
}

export default BulkDuplicateReportHandler;
