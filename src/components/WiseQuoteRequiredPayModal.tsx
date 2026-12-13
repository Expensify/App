import useOnyx from '@hooks/useOnyx';
import usePayWithWiseQuote from '@hooks/usePayWithWiseQuote';

import {clearWiseQuoteRequired} from '@userActions/App';
import {takePaymentsToPayWithQuote} from '@userActions/PaymentsWithoutWiseQuote';

import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect, useEffectEvent} from 'react';

/** Shows the Wise quote for each payment the backend rejected for having none, and pays again once the admin confirms it */
function WiseQuoteRequiredPayModal() {
    // The signal names only the last rejected report, so the quotes open for every kept payment instead
    const [isWiseQuoteRequired] = useOnyx(ONYXKEYS.RAM_ONLY_WISE_QUOTE_REQUIRED, {selector: (wiseQuoteRequired) => !!wiseQuoteRequired});
    const {confirmWiseQuoteAndPay} = usePayWithWiseQuote();

    // Each quote opens on top of the previous one, so the admin confirms them one after another
    const payAgainWithQuotes = useEffectEvent(() => {
        clearWiseQuoteRequired();
        for (const payment of takePaymentsToPayWithQuote()) {
            confirmWiseQuoteAndPay(payment);
        }
    });

    useEffect(() => {
        if (!isWiseQuoteRequired) {
            return;
        }
        payAgainWithQuotes();
    }, [isWiseQuoteRequired]);

    return null;
}

export default WiseQuoteRequiredPayModal;
