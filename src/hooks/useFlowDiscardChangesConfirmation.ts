/** Asks before leaving a flow with unsaved changes. The first step in the stack guards the whole flow, even when a link opened a later step. */
import isActionInsideNamedFlow, {doesStateRetainFlow} from '@libs/Navigation/helpers/isActionInsideNamedFlow';
import {navigationRef} from '@libs/Navigation/Navigation';

import {useNavigation, useNavigationState, useRoute} from '@react-navigation/native';
import {useEffect, useEffectEvent} from 'react';

import useDiscardChangesConfirmation from './useDiscardChangesConfirmation';

type FlowDiscardChangesOptions = {
    screenNames: readonly string[];
    getHasUnsavedChanges: () => boolean;
    onDiscard?: () => void | Promise<void>;

    /** Runs once the user leaves the flow, with or without changes, so scratch state the flow keeps in Onyx doesn't outlive it */
    onLeave?: () => void;
};

function useFlowDiscardChangesConfirmation({screenNames, getHasUnsavedChanges, onDiscard, onLeave}: FlowDiscardChangesOptions) {
    const route = useRoute();
    const navigation = useNavigation();
    const ownerKey = useNavigationState((state) => state.routes.find((screen) => screenNames.includes(screen.name))?.key);
    const isOwner = ownerKey === route.key;
    const leaveFlow = useEffectEvent(() => {
        // Going back to a step that isn't in the stack replaces the first screen, but the user is still in the flow
        const rootState = navigationRef.current?.getRootState();
        if (rootState && doesStateRetainFlow(rootState, screenNames)) {
            return;
        }
        onLeave?.();
    });

    // Leaving without changes shows no prompt, so onDiscard never runs. Cleaning up when the first screen goes away covers every way out of the flow.
    useEffect(() => {
        if (!isOwner) {
            return;
        }
        return () => leaveFlow();
    }, [isOwner]);

    return useDiscardChangesConfirmation({
        getHasUnsavedChanges: () => isOwner && getHasUnsavedChanges(),
        shouldPromptWhenUnfocused: true,
        isNavigationInsideFlow: (action) => isActionInsideNamedFlow(action, screenNames, navigation.getState()?.key),
        onConfirm: onDiscard,
        onTabSwitchDiscard: onDiscard,
    });
}

export default useFlowDiscardChangesConfirmation;
