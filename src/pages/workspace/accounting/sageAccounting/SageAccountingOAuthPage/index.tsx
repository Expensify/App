/** On web the Sage Accounting sign-in never opens this screen, so a deep link to it returns the admin to the Connections page. */
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import {useEffect} from 'react';

type SageAccountingOAuthPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.SAGE_ACCOUNTING_OAUTH>;

function SageAccountingOAuthPage({route}: SageAccountingOAuthPageProps) {
    const policyID = route.params.policyID;

    useEffect(() => {
        // On web the connect flow opens the Sage Accounting OAuth link directly, so this screen has no content. It is
        // only reached via a deep link, so just return to the workspace accounting page. We wait for the RHP open
        // transition to finish first, otherwise goBack fires mid-transition and is dropped.
        const handle = TransitionTracker.runAfterTransitions({
            callback: () => Navigation.goBack(ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID)),
            waitForUpcomingTransition: true,
        });
        return () => handle.cancel();
    }, [policyID]);

    return null;
}

export default SageAccountingOAuthPage;
