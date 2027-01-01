/**
 * Holds a navigation back until the inline input being typed in has saved. The pages a settings page opens find their
 * item by the name in their route, and a rename saved by the press that opens one reaches the settings page's route a few
 * renders later. Opening the page at once would give it the old name, which no longer exists.
 */
import {useRef} from 'react';

type NavigationAfterInlineSave = {
    /** Saves the focused input, then runs `navigate` once that save is done. `navigate` must build its routes when it runs, so they carry a name saved on the way */
    navigateAfterSave: (navigate: () => void) => void;

    /** For each inline input, to follow whether one is being edited */
    trackInputEditing: (isEditing: boolean) => void;

    /** For a rename the page saves, which holds navigation back until `releaseNavigationAfterRename` */
    holdNavigationForRename: () => void;

    /** For when the page's route carries the item's current name again */
    releaseNavigationAfterRename: () => void;
};

/**
 * @param saveFocusedInput - Blurs the input being typed in, which saves it
 */
function useNavigationAfterInlineSave(saveFocusedInput: () => void): NavigationAfterInlineSave {
    const isEditingInputRef = useRef(false);
    const isRenameMissingFromRouteRef = useRef(false);
    const pendingNavigationRef = useRef<(() => void) | undefined>(undefined);

    const runPendingNavigation = () => {
        const navigate = pendingNavigationRef.current;
        pendingNavigationRef.current = undefined;
        navigate?.();
    };

    const navigateAfterSave = (navigate: () => void) => {
        saveFocusedInput();
        // The blur reaches the input at once on web and a moment later in the native apps.
        if (!isEditingInputRef.current && !isRenameMissingFromRouteRef.current) {
            navigate();
            return;
        }
        pendingNavigationRef.current = navigate;
    };

    const trackInputEditing = (isEditing: boolean) => {
        isEditingInputRef.current = isEditing;
        if (isEditing || isRenameMissingFromRouteRef.current) {
            return;
        }
        runPendingNavigation();
    };

    const holdNavigationForRename = () => {
        isRenameMissingFromRouteRef.current = true;
    };

    const releaseNavigationAfterRename = () => {
        isRenameMissingFromRouteRef.current = false;
        runPendingNavigation();
    };

    return {navigateAfterSave, trackInputEditing, holdNavigationForRename, releaseNavigationAfterRename};
}

export default useNavigationAfterInlineSave;
