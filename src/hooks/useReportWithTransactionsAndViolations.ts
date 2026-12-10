import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction, TransactionViolation} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import useReportTransactionsAndViolations from './useReportTransactionsAndViolations';

const DEFAULT_TRANSACTIONS: Record<string, Transaction> = {};
const DEFAULT_FILTERED_TRANSACTIONS: Transaction[] = [];
const DEFAULT_VIOLATIONS: Record<string, TransactionViolation[]> = {};

function useReportWithTransactionsAndViolations(reportID?: string): [OnyxEntry<Report>, Transaction[], OnyxCollection<TransactionViolation[]>] {
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);

    const {transactions, violations} = useReportTransactionsAndViolations(reportID ?? String(CONST.DEFAULT_NUMBER_ID)) ?? {
        transactions: DEFAULT_TRANSACTIONS,
        violations: DEFAULT_VIOLATIONS,
    };
    const {isOffline} = useNetwork();
    const filteredTransactions = Object.values(transactions).filter((transaction) => isOffline || transaction?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

    return [report, filteredTransactions ?? DEFAULT_FILTERED_TRANSACTIONS, violations];
}

export default useReportWithTransactionsAndViolations;
