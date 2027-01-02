/**
 * Asks "Discard changes?" before the user switches to another tab of the create expense page while the flow holds their input.
 * Switching tabs already clears the draft, so Discard has nothing extra to do.
 */
import {useRegisterTabSwitchGuard} from '@libs/Navigation/TabSwitchGuardContext';

import {useRoute} from '@react-navigation/native';
import noop from 'lodash/noop';

type CreateFlowTabSwitchGuardProps = {
    /** Whether switching away from this tab would lose the user's input */
    hasUnsavedChanges: boolean;

    /** Runs after the user picks Cancel and stays on this tab */
    onCancel?: () => void;
};

function CreateFlowTabSwitchGuard({hasUnsavedChanges, onCancel}: CreateFlowTabSwitchGuardProps) {
    // Rendered inside the tab, so this is the tab's own route
    const route = useRoute();
    useRegisterTabSwitchGuard(route.name, () => hasUnsavedChanges, noop, onCancel);
    return null;
}

export default CreateFlowTabSwitchGuard;
