import MenuItem from '@components/MenuItem';

import useDefaultWorkspaceTravelGuard from '@hooks/useDefaultWorkspaceTravelGuard';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';

import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import Navigation from '@libs/Navigation/Navigation';
import {openTravelDotLink, shouldOpenTravelDotLinkWeb} from '@libs/openTravelDotLink';
import {hasAcceptedTravelTerms, isPaidGroupPolicy} from '@libs/PolicyUtils';

import FABFocusableMenuItem from '@pages/inbox/sidebar/FABPopoverContent/FABFocusableMenuItem';
import FABMenuItemIcon from '@pages/inbox/sidebar/FABPopoverContent/FABMenuItemIcon';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import {primaryLoginSelector} from '@src/selectors/Account';
import {createHasTravelEnabledPolicySelector} from '@src/selectors/Policy';
import {emailSelector} from '@src/selectors/Session';

import {Str} from 'expensify-common';
import React from 'react';

const ITEM_ID = CONST.FAB_MENU_ITEM_IDS.TRAVEL;

function TravelMenuItem() {
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const icons = useMemoizedLazyExpensifyIcons(['Suitcase']);
    const [activePolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${activePolicyID}`);
    const [travelSettings] = useOnyx(ONYXKEYS.NVP_TRAVEL_SETTINGS);
    const [primaryLogin] = useOnyx(ONYXKEYS.ACCOUNT, {selector: primaryLoginSelector});
    const [sessionEmail] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const hasTravelEnabledPolicySelector = createHasTravelEnabledPolicySelector(sessionEmail);
    const [hasTravelEnabledPolicy] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: hasTravelEnabledPolicySelector});
    const blockIfTravelUnavailable = useDefaultWorkspaceTravelGuard({shouldRequireCompletedSetup: false});
    const isBlockedFromSpotnanaTravel = isBetaEnabled(CONST.BETAS.PREVENT_SPOTNANA_TRAVEL);
    const primaryContactMethod = primaryLogin ?? sessionEmail ?? '';
    const isVisible = !!hasTravelEnabledPolicy;

    const isTravelEnabled =
        !isBlockedFromSpotnanaTravel &&
        !!primaryContactMethod &&
        !Str.isSMSLogin(primaryContactMethod) &&
        isPaidGroupPolicy(activePolicy) &&
        hasAcceptedTravelTerms(activePolicy, travelSettings);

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

    const shouldOpenInNewWindow = isTravelEnabled && shouldOpenTravelDotLinkWeb();

    return (
        <FABFocusableMenuItem
            sentryLabel={CONST.SENTRY_LABEL.FAB_MENU.BOOK_TRAVEL}
            itemId={ITEM_ID}
            isVisible={isVisible}
            testID={CONST.SENTRY_LABEL.FAB_MENU.BOOK_TRAVEL}
            onPress={() => interceptAnonymousUser(() => openTravel(), session)}
        >
            <MenuItem.Leading>
                <FABMenuItemIcon src={icons.Suitcase} />
            </MenuItem.Leading>
            <MenuItem.Content>
                <MenuItem.Title>{translate('travel.bookTravel')}</MenuItem.Title>
            </MenuItem.Content>
            {shouldOpenInNewWindow && (
                <MenuItem.Trailing>
                    <MenuItem.NewWindowIcon />
                </MenuItem.Trailing>
            )}
        </FABFocusableMenuItem>
    );
}

export default TravelMenuItem;
