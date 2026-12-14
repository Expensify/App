import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMappedPolicies from '@hooks/useMappedPolicies';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePreferredPolicy from '@hooks/usePreferredPolicy';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {shouldShowPolicy} from '@libs/PolicyUtils';

import FABFocusableMenuItem from '@pages/inbox/sidebar/FABPopoverContent/FABFocusableMenuItem';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import {policyMapper} from '@src/selectors/Policy';
import {emailSelector} from '@src/selectors/Session';
import type * as OnyxTypes from '@src/types/onyx';

import type {ImageContentFit} from 'expo-image';
import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

const ITEM_ID = CONST.FAB_MENU_ITEM_IDS.NEW_WORKSPACE;

function NewWorkspaceMenuItem() {
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const icons = useMemoizedLazyExpensifyIcons(['NewWorkspace']);
    const {isOffline} = useNetwork();
    const [isLoading = false] = useOnyx(ONYXKEYS.IS_LOADING_APP);
    const [sessionEmail] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const [allPolicies] = useMappedPolicies(policyMapper);
    const {isRestrictedPolicyCreation} = usePreferredPolicy();
    const shouldShowNewWorkspaceButton =
        !isRestrictedPolicyCreation && Object.values(allPolicies ?? {}).every((policy) => !shouldShowPolicy(policy as OnyxEntry<OnyxTypes.Policy>, !!isOffline, sessionEmail));

    const isVisible = !isLoading && shouldShowNewWorkspaceButton;

    const createWorkspace = async (menuHidden?: Promise<void>) => {
        const session = await Onyx.get(ONYXKEYS.SESSION);
        await menuHidden;
        interceptAnonymousUser(() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CONFIRMATION.path)), session);
    };

    return (
        <FABFocusableMenuItem
            sentryLabel={CONST.SENTRY_LABEL.FAB_MENU.NEW_WORKSPACE}
            itemId={ITEM_ID}
            isVisible={isVisible}
            pressableTestID={CONST.SENTRY_LABEL.FAB_MENU.NEW_WORKSPACE}
            displayInDefaultIconColor
            contentFit={'contain' as ImageContentFit}
            icon={icons.NewWorkspace}
            iconWidth={variables.w46}
            iconHeight={variables.h40}
            title={translate('workspace.new.newWorkspace')}
            description={translate('workspace.new.getTheExpensifyCardAndMore')}
            onPress={createWorkspace}
            shouldCallAfterModalHide={shouldUseNarrowLayout}
            shouldPassMenuHidden
            shouldIgnoreCompactStyle
        />
    );
}

export default NewWorkspaceMenuItem;
