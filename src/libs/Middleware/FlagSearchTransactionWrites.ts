/**
 * Tells Search which transactions a successful user write changed on the server.
 *
 * A request that rolls a transaction back in its failureData is a mutation of that transaction. Reads that also
 * write transactions, like OpenReport seeding one from a Search row, have nothing to roll back, so they never count.
 * Resolving a rejection only changes violations, so it explicitly signals the expense after server success.
 */
import {WRITE_COMMANDS} from '@libs/API/types';
import type {Middleware} from '@libs/Request';

import notifySearchOfTransactionWrites from '@userActions/notifySearchOfTransactionWrites';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

const flagSearchTransactionWrites: Middleware = (requestResponse, request, isFromSequentialQueue) =>
    requestResponse.then((response) => {
        if (isFromSequentialQueue && response?.jsonCode === CONST.JSON_CODE.SUCCESS) {
            notifySearchOfTransactionWrites(request.failureData);
            if (request.command === WRITE_COMMANDS.MARK_TRANSACTION_VIOLATION_AS_RESOLVED && typeof request.data?.transactionID === 'string' && request.data.transactionID) {
                notifySearchOfTransactionWrites([{key: `${ONYXKEYS.COLLECTION.TRANSACTION}${request.data.transactionID}`}]);
            }
        }
        return response;
    });

export default flagSearchTransactionWrites;
