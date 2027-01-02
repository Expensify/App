import useOnyx from '@hooks/useOnyx';

import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect, useRef} from 'react';

function useDismissModalsOnSessionChange(dismissModals: () => void) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {
        selector: (value) => (value ? {accountID: value.accountID, authTokenType: value.authTokenType, isAuthenticated: !!value.authToken} : undefined),
    });
    const previousSession = useRef<typeof session>(undefined);

    useEffect(() => {
        const previous = previousSession.current;
        previousSession.current = session;

        if (!previous) {
            return;
        }

        // Switching into a copilot account replaces the token first. The account ID stays the same until the new account has loaded.
        const hasAccountChanged = previous.accountID !== session?.accountID || previous.authTokenType !== session?.authTokenType;
        if (hasAccountChanged || (previous.isAuthenticated && !session?.isAuthenticated)) {
            dismissModals();
        }
    }, [session, dismissModals]);
}

export default useDismissModalsOnSessionChange;
