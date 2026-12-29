/** The red "missing amount" or "missing merchant" text an expense row shows until a scan fills those in */
import type {LocaleContextProps} from '@components/LocaleContextProvider';

import type {Report, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {isSettled} from './ReportUtils';
import {hasMissingSmartscanFields, isAmountMissing, isMerchantMissing} from './TransactionUtils';

function getTransactionMissingFieldError(transaction: Transaction, report: OnyxEntry<Report>, translate: LocaleContextProps['translate']): string {
    if (isSettled(report) || !hasMissingSmartscanFields(transaction, report)) {
        return '';
    }

    const amountMissing = isAmountMissing(transaction);
    const merchantMissing = isMerchantMissing(transaction);
    if (amountMissing && merchantMissing) {
        return translate('violations.reviewRequired');
    }
    if (amountMissing) {
        return translate('iou.missingAmount');
    }
    if (merchantMissing) {
        return translate('iou.missingMerchant');
    }
    return '';
}

export default getTransactionMissingFieldError;
