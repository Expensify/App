/**
 * Asks "Discard changes?" when the user closes a create expense flow from any step while it holds their input. Use it on the
 * flow's first screen: going back between steps never removes that screen, so it doesn't prompt.
 */
import {haveDraftsUserEdits} from '@libs/MoneyRequestUtils';

import type {IOURequestType} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {useState} from 'react';

import useDiscardChangesConfirmation from './useDiscardChangesConfirmation';
import useOnyx from './useOnyx';

type UseCreateFlowDiscardGuardParams = {
    /** Whether to guard the flow. Only the first screen of a create expense flow should. */
    isEnabled: boolean;

    /** The draft's request type. Switching tabs replaces the draft, so input reported for the old draft no longer counts. */
    requestType?: IOURequestType;

    /** Runs after the user picks Discard, before the flow closes */
    onBeforeClose?: () => void | Promise<void>;

    /** Runs after the user picks Cancel and stays in the flow */
    onCancel?: () => void;
};

type CreateFlowDiscardGuard = {
    /** Whether closing the flow would lose the user's input */
    isFlowDirty: boolean;

    /** Whether the discard prompt is showing, so the inputs under it can stay read-only */
    isDiscardModalVisible: boolean;

    /** Takes input the first screen holds that the drafts don't, such as a minus sign typed without digits */
    setHasUnsavedInput: (hasUnsavedInput: boolean) => void;
};

function useCreateFlowDiscardGuard({isEnabled, requestType, onBeforeClose, onCancel}: UseCreateFlowDiscardGuardParams): CreateFlowDiscardGuard {
    // Starting a flow clears all drafts, so every draft here belongs to this flow. Multi-scan has one draft per receipt.
    const [doDraftsHaveUserEdits] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT, {selector: haveDraftsUserEdits});

    const [hasUnsavedInput, setHasUnsavedInput] = useState(false);
    // The screen that reported the input can stay mounted under the hidden tab, so it can't take it back itself
    const [previousRequestType, setPreviousRequestType] = useState(requestType);
    if (previousRequestType !== requestType) {
        setPreviousRequestType(requestType);
        setHasUnsavedInput(false);
    }

    const [isDiscardModalVisible, setIsDiscardModalVisible] = useState(false);
    const isFlowDirty = isEnabled && (!!doDraftsHaveUserEdits || hasUnsavedInput);

    useDiscardChangesConfirmation({
        getHasUnsavedChanges: () => isFlowDirty,
        shouldPromptWhenUnfocused: isEnabled,
        onVisibilityChange: setIsDiscardModalVisible,
        onConfirm: onBeforeClose,
        onCancel,
    });

    return {isFlowDirty, isDiscardModalVisible, setHasUnsavedInput};
}

export default useCreateFlowDiscardGuard;
export type {UseCreateFlowDiscardGuardParams};
