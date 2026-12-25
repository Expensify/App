import useBulkDuplicateAction from '@hooks/useBulkDuplicateAction';

import type {Policy, Report, Transaction} from '@src/types/onyx';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {useEffect} from 'react';

type BulkDuplicateHandlerProps = {
    selectedTransactionsKeys: string[];
    allTransactions: OnyxCollection<Transaction>;
    allReports: OnyxCollection<Report> | undefined;
    searchData: SearchResultDataType | undefined;
    onHandlerReady: (handler: () => void | Promise<void>) => void;
    onAfterDuplicate?: () => void;

    /** The expense report the selection was made on, so the copies can stay on it when it can accept them */
    sourceReport?: OnyxEntry<Report>;
    sourceChatReport?: OnyxEntry<Report>;
    sourcePolicy?: OnyxEntry<Policy>;
};

/**
 * Invisible component that builds the bulk duplicate handler. It is mounted only while the
 * duplicate option is visible, so the Onyx subscriptions in useBulkDuplicateAction exist only while that option is shown.
 */
function BulkDuplicateHandler({
    selectedTransactionsKeys,
    allTransactions,
    allReports,
    searchData,
    onHandlerReady,
    onAfterDuplicate,
    sourceReport,
    sourceChatReport,
    sourcePolicy,
}: BulkDuplicateHandlerProps) {
    const handleDuplicate = useBulkDuplicateAction({
        selectedTransactionsKeys,
        allTransactions,
        allReports,
        searchData,
        onAfterDuplicate,
        sourceReport,
        sourceChatReport,
        sourcePolicy,
    });

    useEffect(() => {
        onHandlerReady(handleDuplicate);
    }, [handleDuplicate, onHandlerReady]);

    return null;
}

export default BulkDuplicateHandler;
