import CompactMenuContext from '@components/CompactMenuContext';
import Icon from '@components/Icon';
import MenuItem from '@components/MenuItem';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMappedPolicies from '@hooks/useMappedPolicies';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePreferredPolicy from '@hooks/usePreferredPolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {shouldShowPolicy} from '@libs/PolicyUtils';

import FABFocusableMenuItem from '@pages/inbox/sidebar/FABPopoverContent/FABFocusableMenuItem';
import {useFABMenuContext} from '@pages/inbox/sidebar/FABPopoverContent/FABMenuContext';
import FABMenuItemIcon from '@pages/inbox/sidebar/FABPopoverContent/FABMenuItemIcon';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import {policyMapper} from '@src/selectors/Policy';
import {emailSelector} from '@src/selectors/Session';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

const ITEM_ID = CONST.FAB_MENU_ITEM_IDS.NEW_WORKSPACE;

function NewWorkspaceMenuItem() {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {shouldShowIconTiles} = useFABMenuContext();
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
        // The illustration row keeps its full size, so it opts out of the tighter compact menu styles
        <CompactMenuContext.Provider value={false}>
            <FABFocusableMenuItem
                sentryLabel={CONST.SENTRY_LABEL.FAB_MENU.NEW_WORKSPACE}
                itemId={ITEM_ID}
                isVisible={isVisible}
                testID={CONST.SENTRY_LABEL.FAB_MENU.NEW_WORKSPACE}
                onPress={createWorkspace}
                shouldPassMenuHidden
            >
                <MenuItem.Leading>
                    {shouldShowIconTiles ? (
                        <FABMenuItemIcon src={icons.NewWorkspace} />
                    ) : (
                        <View style={styles.popoverMenuIcon}>
                            <Icon
                                src={icons.NewWorkspace}
                                width={variables.w46}
                                height={variables.h40}
                                contentFit="contain"
                            />
                        </View>
                    )}
                </MenuItem.Leading>
                <MenuItem.Content>
                    <MenuItem.Title>{translate('workspace.new.newWorkspace')}</MenuItem.Title>
                    <MenuItem.Description>{translate('workspace.new.getTheExpensifyCardAndMore')}</MenuItem.Description>
                </MenuItem.Content>
            </FABFocusableMenuItem>
        </CompactMenuContext.Provider>
    );
}

export default NewWorkspaceMenuItem;
