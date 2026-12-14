import {canSendInvoice} from '@libs/PolicyUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import {emailSelector} from '@src/selectors/Session';

import useOnyx from './useOnyx';

/**
 * Whether the user can send invoices, meaning they are an admin of an active workspace with Invoices enabled. The selector
 * returns a boolean, so a policy change that keeps it re-renders nothing.
 */
function useCanSendInvoice(): boolean {
    const [sessionEmail] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const [canSendInvoices = false] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: (policies) => canSendInvoice(policies, sessionEmail)});
    return canSendInvoices;
}

export default useCanSendInvoice;
