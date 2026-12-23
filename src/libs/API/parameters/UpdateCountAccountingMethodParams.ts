import type {CountExport} from '@src/types/onyx/Policy';

type UpdateCountAccountingMethodParams = {
    /** The workspace where the setting is updated. */
    policyID: string;

    /** Whether auto-sync exports reports when they're final approved (accrual) or paid (cash). */
    accountingMethod: CountExport['accountingMethod'];
};

export default UpdateCountAccountingMethodParams;
