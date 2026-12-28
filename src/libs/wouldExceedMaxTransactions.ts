// A move only adds expenses that aren't already on the destination report.
import CONST from '@src/CONST';
import type {Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

function wouldExceedMaxTransactions(destinationReport: OnyxEntry<Report>, numberOfExpensesToMove: number): boolean {
    return (destinationReport?.transactionCount ?? 0) + numberOfExpensesToMove > CONST.REPORT.MAX_TRANSACTIONS;
}

export default wouldExceedMaxTransactions;
