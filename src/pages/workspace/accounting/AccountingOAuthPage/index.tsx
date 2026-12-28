/**
 * An accounting integration's sign-in route on web. The connect flow opens the sign-in in a new tab, so this route is only
 * reached from a deep link, and it goes straight back to the workspace's Connections page.
 */
import Navigation from '@libs/Navigation/Navigation';
import TransitionTracker from '@libs/Navigation/TransitionTracker';

import ROUTES from '@src/ROUTES';

import {useEffect} from 'react';

import type AccountingOAuthPageProps from './types';

function AccountingOAuthPage({policyID}: AccountingOAuthPageProps) {
    useEffect(() => {
        // Wait for the RHP open transition to finish first, otherwise goBack fires mid-transition and is dropped
        const handle = TransitionTracker.runAfterTransitions({
            callback: () => Navigation.goBack(ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID)),
            waitForUpcomingTransition: true,
        });
        return () => handle.cancel();
    }, [policyID]);

    return null;
}

export default AccountingOAuthPage;
