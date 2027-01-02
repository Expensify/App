/**
 * Returns to the workspace members list when a bulk-edit page has no members selected. The selection only lives in
 * memory, so a page opened from a link or after a refresh has nothing to act on. A page covered by another screen waits
 * until the user comes back, because going back from there would close the screen on top.
 */
import Navigation from '@libs/Navigation/Navigation';

import ROUTES from '@src/ROUTES';

import {useIsFocused} from '@react-navigation/native';
import {useEffect} from 'react';

type UseRedirectToWorkspaceMembersWithoutSelectionParams = {
    policyID: string;
    /** Number of members selected on this workspace's member list. */
    selectedMemberCount: number;
};

function useRedirectToWorkspaceMembersWithoutSelection({policyID, selectedMemberCount}: UseRedirectToWorkspaceMembersWithoutSelectionParams): void {
    const isFocused = useIsFocused();

    useEffect(() => {
        if (selectedMemberCount > 0 || !isFocused) {
            return;
        }

        // After a refresh this runs before the navigation container is ready, when goBack() would be dropped, so it waits for it
        let isCancelled = false;
        Navigation.isNavigationReady().then(() => {
            if (isCancelled) {
                return;
            }
            Navigation.goBack(ROUTES.WORKSPACE_MEMBERS.getRoute(policyID));
        });

        return () => {
            isCancelled = true;
        };
    }, [selectedMemberCount, policyID, isFocused]);
}

export default useRedirectToWorkspaceMembersWithoutSelection;
