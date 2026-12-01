import useOnyx from '@hooks/useOnyx';
import usePayWithWiseQuote from '@hooks/usePayWithWiseQuote';

import {clearWiseQuoteRequired, takePaymentsToPayWithQuote} from '@userActions/PaymentsWithoutWiseQuote';

import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect, useEffectEvent} from 'react';

/** Shows the Wise quote for each payment the backend rejected for having none, and pays again once the admin confirms it */
function WiseQuoteRequiredPayModal() {
    const [wiseQuoteRequired] = useOnyx(ONYXKEYS.RAM_ONLY_WISE_QUOTE_REQUIRED);
    const reportIDToQuote = wiseQuoteRequired?.reportID;
    const {confirmWiseQuoteAndPay} = usePayWithWiseQuote();

    // Each quote opens on top of the previous one, so the admin confirms them one after another
    const payAgainWithQuotes = useEffectEvent(() => {
        clearWiseQuoteRequired();
        for (const payment of takePaymentsToPayWithQuote()) {
            confirmWiseQuoteAndPay(payment);
        }
    });

    useEffect(() => {
        if (!reportIDToQuote) {
            return;
        }
        payAgainWithQuotes();
    }, [reportIDToQuote]);

    return null;
}

export default WiseQuoteRequiredPayModal;
