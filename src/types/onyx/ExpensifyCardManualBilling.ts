import type CONST from '@src/CONST';

/** A partial settlement an admin queued for the next billing run */
type QueuedPartialExpensifyCardSettlement = {
    /** A full settlement is the "true" string instead */
    type: typeof CONST.EXPENSIFY_CARD.SETTLEMENT_TYPE.PARTIAL;

    /** The rounded amount, in cents */
    amount: number;
};

/** What is queued for the next billing run: "true" for a full settlement, the partial object, or an empty string for nothing */
type ExpensifyCardManualBilling = string | QueuedPartialExpensifyCardSettlement;

export default ExpensifyCardManualBilling;
