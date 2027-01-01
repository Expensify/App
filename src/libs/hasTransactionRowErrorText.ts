/** Cheap check for whether an expense row has any red error text, so rows without it skip reading the report's actions to build that text */
import type {ReportActions, Transaction, TransactionViolation} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

function hasTransactionRowErrorText(
    transaction: Transaction,
    violations: TransactionViolation[] | undefined,
    missingFieldError: string | undefined,
    transactionThreadActions: OnyxEntry<ReportActions>,
): boolean {
    const hasThreadErrors = Object.values(transactionThreadActions ?? {}).some((action) => !isEmptyObject(action.errors));
    return !!violations?.length || !!missingFieldError || !isEmptyObject(transaction.errors) || hasThreadErrors;
}

export default hasTransactionRowErrorText;
