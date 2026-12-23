/**
 * Creates a vendor on a workspace and applies it to the current expense. Shared by the expense
 * Vendor picker search-create row and the dedicated Add vendor step.
 */
import {createPolicyVendor} from '@libs/actions/Policy/Vendor';

import type {Policy, Report, Transaction, TransactionViolation} from '@src/types/onyx';

import useLocalize from './useLocalize';

type UseCreateAndApplyVendorParams = {
    /** Workspace where the vendor is created */
    policy: Policy | undefined;

    /** Display name of the connected accounting integration for failure copy */
    integrationName: string;

    /** Expense transaction receiving the newly created vendor */
    transactionID: string;

    /** True when editing an unsaved draft transaction during expense creation */
    isDraft: boolean;

    /** Current transaction object */
    transaction: Transaction | undefined;

    /** Transaction thread report */
    transactionThreadReport: Report | undefined;

    /** Parent expense report */
    parentReport: Report | undefined;

    /** Delegate account ID when acting on behalf of another user */
    delegateAccountID: number | undefined;

    /** Current transaction violations */
    transactionViolations: TransactionViolation[] | undefined;
};

function useCreateAndApplyVendor({
    policy,
    integrationName,
    transactionID,
    isDraft,
    transaction,
    transactionThreadReport,
    parentReport,
    delegateAccountID,
    transactionViolations,
}: UseCreateAndApplyVendorParams) {
    const {translate} = useLocalize();

    return (vendorName: string): boolean => {
        const trimmedName = vendorName.trim();
        if (!policy?.id || !trimmedName) {
            return false;
        }
        createPolicyVendor({
            policyID: policy.id,
            vendorName: trimmedName,
            failureMessage: translate('workspace.vendors.createFailureMessage', trimmedName, integrationName),
            transactionID,
            isDraft,
            transaction,
            transactionThreadReport,
            parentReport,
            policy,
            delegateAccountID,
            transactionViolations,
        });
        return true;
    };
}

export default useCreateAndApplyVendor;
