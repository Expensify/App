import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';

import useOnyx from '@hooks/useOnyx';

import {connect} from '@libs/actions/Delegate';
import getCurrentUrl from '@libs/Navigation/currentUrl';
import {getSearchParamFromUrl} from '@libs/Url';

import ONYXKEYS from '@src/ONYXKEYS';

import React, {Suspense, use} from 'react';

let connectPromise: Promise<boolean | undefined> | null = null;

/**
 * Starts connect() once and hands back the same promise afterwards. The cache lives at module level so it survives
 * the unmount/remount cycles caused by Onyx.clear() inside connect(). It is called during render, but it writes only
 * the first time, so every render gets the same promise for use().
 */
function getConnectPromise(params: Parameters<typeof connect>[0]): Promise<boolean | undefined> {
    connectPromise ??= connect(params) ?? Promise.resolve(undefined);
    return connectPromise;
}

type DelegatorConnectGateProps = {
    delegatorEmail: string;
    children: React.ReactNode;
};

/**
 * Gate component — only mounted when delegatorEmail exists.
 * Owns Onyx subscriptions needed for Delegate.connect() and suspends
 * via use() until the connect promise resolves.
 */
function DelegatorConnectGate({children, delegatorEmail}: DelegatorConnectGateProps) {
    const [account] = useOnyx(ONYXKEYS.ACCOUNT);
    const [credentials] = useOnyx(ONYXKEYS.CREDENTIALS);
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);

    use(
        getConnectPromise({
            email: delegatorEmail,
            delegatedAccess: account?.delegatedAccess,
            credentials,
            session,
            activePolicyID,
        }),
    );

    return children;
}

/**
 * Cheap composable guard. Parses URL for delegatorEmail.
 * If absent, renders children directly (no hooks, no Onyx, no Suspense).
 * If present, wraps children in Suspense + DelegatorConnectGate.
 */
function DelegatorConnectGuard({children}: {children: React.ReactNode}) {
    const delegatorEmail = getSearchParamFromUrl(getCurrentUrl(), 'delegatorEmail');

    if (!delegatorEmail) {
        return children;
    }

    return (
        // No "Go Back" button: this fallback replaces the whole AuthScreens navigator while connect() clears Onyx, so there is no screen to go back to.
        <Suspense fallback={<FullScreenLoadingIndicator shouldUseGoBackButton={false} />}>
            <DelegatorConnectGate delegatorEmail={delegatorEmail}>{children}</DelegatorConnectGate>
        </Suspense>
    );
}

export default DelegatorConnectGuard;
