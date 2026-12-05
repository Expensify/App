import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

/** The settlement an admin is about to confirm on the second Settle balance page */
type ExpensifyCardSettlementPreview = {
    /** Unset until the first page records a choice */
    settlementType?: ValueOf<typeof CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE>;

    /** The entered amount, in cents */
    requestedAmount?: number;

    /** The amount the backend rounded up to whole transactions, in cents */
    roundedAmount?: number;

    /** Whether the rounded amount settles everything outstanding */
    isEverythingEligible?: boolean;
};

export default ExpensifyCardSettlementPreview;
