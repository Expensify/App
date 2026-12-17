// Picks the reason the backend would reject a Submit. It lives outside TransactionUtils because it needs
// hasOnlyHeldExpenses from ReportUtils, and ReportUtils imports TransactionUtils.
import CONST from '@src/CONST';
import type {Transaction} from '@src/types/onyx';

import type {SubmitBlockReason} from './TransactionUtils';

import {hasOnlyHeldExpenses} from './ReportUtils';
import {hasHeldCorporateCardExpenses, hasOnlyPendingCardTransactions} from './TransactionUtils';

/**
 * Get the reason the backend would reject submitting a report with these expenses, or undefined when Submit can go ahead.
 * Every Submit entry point calls this so they block the same reports.
 */
function getSubmitBlockReason(transactions: Transaction[], isCardStatementReport: boolean): SubmitBlockReason | undefined {
    if (hasOnlyPendingCardTransactions(transactions)) {
        return CONST.REPORT.SUBMIT_BLOCK_REASON.PENDING_CARD;
    }
    if (hasOnlyHeldExpenses(transactions)) {
        return CONST.REPORT.SUBMIT_BLOCK_REASON.ALL_HELD;
    }
    if (isCardStatementReport && hasHeldCorporateCardExpenses(transactions)) {
        return CONST.REPORT.SUBMIT_BLOCK_REASON.HELD_CORPORATE_CARD_ON_STATEMENT;
    }
    return undefined;
}

export default getSubmitBlockReason;
