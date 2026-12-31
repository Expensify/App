import {generateReportID} from '@libs/ReportUtils';

import {startMoneyRequest} from '@userActions/IOU/MoneyRequest';

import type {IOUType} from '@src/CONST';
import CONST from '@src/CONST';
import type {Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useEffect} from 'react';

type MoneyRequestInitializerProps = {
    transaction: OnyxEntry<Transaction>;
    iouType: IOUType;
    reportID: string;
    draftTransactionIDs: string[] | undefined;
};

/**
 * Side-effect-only component that initializes a money request (calls startMoneyRequest)
 * on mount when there is no initialized transaction. Participants can arrive later through Onyx.
 */
function MoneyRequestInitializer({transaction, iouType, reportID, draftTransactionIDs}: MoneyRequestInitializerProps) {
    useEffect(() => {
        if (transaction?.transactionID) {
            return;
        }

        startMoneyRequest(
            iouType ?? CONST.IOU.TYPE.CREATE,
            // When starting to create an expense from the global FAB, If there is not an existing report yet, a random optimistic reportID is generated and used
            // for all of the routes in the creation flow.
            reportID ?? generateReportID(),
            draftTransactionIDs,
        );
        // eslint-disable-next-line react-hooks/exhaustive-deps -- we don't want this effect to run again
    }, []);

    return null;
}

MoneyRequestInitializer.displayName = 'MoneyRequestInitializer';

export default MoneyRequestInitializer;
