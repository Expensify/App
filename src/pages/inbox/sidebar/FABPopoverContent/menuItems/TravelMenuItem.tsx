import useCanOpenTravelDot from '@hooks/useCanOpenTravelDot';
import useDefaultWorkspaceTravelGuard from '@hooks/useDefaultWorkspaceTravelGuard';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import Navigation from '@libs/Navigation/Navigation';
import {openTravelDotLink, shouldOpenTravelDotLinkWeb} from '@libs/openTravelDotLink';

import FABFocusableMenuItem from '@pages/inbox/sidebar/FABPopoverContent/FABFocusableMenuItem';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import {createHasTravelEnabledPolicySelector} from '@src/selectors/Policy';
import {emailSelector} from '@src/selectors/Session';

import React from 'react';

const ITEM_ID = CONST.FAB_MENU_ITEM_IDS.TRAVEL;

function TravelMenuItem() {
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Suitcase', 'NewWindow']);
    const [activePolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${activePolicyID}`);
    const [sessionEmail] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const hasTravelEnabledPolicySelector = createHasTravelEnabledPolicySelector(sessionEmail);
    const [hasTravelEnabledPolicy] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: hasTravelEnabledPolicySelector});
    const blockIfTravelUnavailable = useDefaultWorkspaceTravelGuard({shouldRequireCompletedSetup: false});
    const isTravelEnabled = useCanOpenTravelDot(activePolicy);
    const isVisible = !!hasTravelEnabledPolicy;

    const openTravel = () => {
        if (blockIfTravelUnavailable()) {
            return;
        }

        if (isTravelEnabled) {
            openTravelDotLink(activePolicy?.id);
            return;
        }
        Navigation.navigate(ROUTES.TRAVEL_MY_TRIPS.getRoute(activePolicy?.id));
    };

    return (
        <FABFocusableMenuItem
            sentryLabel={CONST.SENTRY_LABEL.FAB_MENU.BOOK_TRAVEL}
            itemId={ITEM_ID}
            isVisible={isVisible}
            pressableTestID={CONST.SENTRY_LABEL.FAB_MENU.BOOK_TRAVEL}
            icon={icons.Suitcase}
            title={translate('travel.bookTravel')}
            iconRight={isTravelEnabled && shouldOpenTravelDotLinkWeb() ? icons.NewWindow : undefined}
            shouldShowRightIcon={!!(isTravelEnabled && shouldOpenTravelDotLinkWeb())}
            onPress={() => interceptAnonymousUser(() => openTravel(), session)}
        />
    );
}

export default TravelMenuItem;
