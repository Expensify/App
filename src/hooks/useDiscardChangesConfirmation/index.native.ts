import {ModalActions} from '@components/Modal/Global/ModalContext';

import useConfirmModal from '@hooks/useConfirmModal';
import useLocalize from '@hooks/useLocalize';

import {isReplayingDiscardedNavigation, markDiscardPromptOpen, runWhileReplayingDiscardedNavigation, settleDiscardPrompt} from '@libs/Navigation/helpers/discardPromptState';
import navigationRef from '@libs/Navigation/navigationRef';
import {useRegisterTabSwitchGuard} from '@libs/Navigation/TabSwitchGuardContext';

import type {NavigationAction} from '@react-navigation/native';

import {useFocusEffect, usePreventRemove} from '@react-navigation/native';
import {useEffect, useRef} from 'react';
import {BackHandler} from 'react-native';

import type {DiscardChangesConfirmation} from './types';
import type UseDiscardChangesConfirmationOptions from './types';

import getDiscardChangesModalConfig from './getDiscardChangesModalConfig';
import runDiscardConfirmation from './runDiscardConfirmation';
import useDiscardPromptGate from './useDiscardPromptGate';

function useDiscardChangesConfirmation({
    getHasUnsavedChanges,
    onCancel,
    onVisibilityChange,
    onConfirm,
    onTabSwitchDiscard,
    shouldCloseRHPOnDiscard = false,
    shouldPromptWhenUnfocused = false,
}: UseDiscardChangesConfirmationOptions): DiscardChangesConfirmation {
    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const blockedNavigationAction = useRef<NavigationAction | undefined>(undefined);
    const isDiscardModalOpen = useRef(false);
    const {routeName, isFocused, hasUnsavedChanges, shouldPromptFor, getActionToReplay, suppressDiscardPrompt} = useDiscardPromptGate({
        getHasUnsavedChanges,
        shouldCloseRHPOnDiscard,
        shouldPromptWhenUnfocused,
    });

    // Callers derive dirtiness from current values and baselines, so this is safe to read during render.
    // The other checks (saving, muted, the flow being on screen) read refs and the navigation state, so the callback below runs them.
    const shouldPreventRemove = (shouldPromptWhenUnfocused || isFocused) && getHasUnsavedChanges();

    useRegisterTabSwitchGuard(routeName, hasUnsavedChanges, onTabSwitchDiscard, onCancel);

    // Signing out closes the prompt without an answer, so code that waits for one has to be released here
    useEffect(
        () => () => {
            if (!isDiscardModalOpen.current) {
                return;
            }
            settleDiscardPrompt(false);
        },
        [],
    );

    const showDiscardModal = (blockedAction?: NavigationAction) => {
        blockedNavigationAction.current = blockedAction;
        isDiscardModalOpen.current = true;
        markDiscardPromptOpen();
        onVisibilityChange?.(true);
        showConfirmModal(getDiscardChangesModalConfig(translate)).then((result) => {
            isDiscardModalOpen.current = false;
            onVisibilityChange?.(false);
            if (result.action !== ModalActions.CONFIRM) {
                blockedNavigationAction.current = undefined;
                settleDiscardPrompt(false);
                onCancel?.();
                return;
            }
            const confirmNavigation = () => {
                runWhileReplayingDiscardedNavigation(() => {
                    if (blockedNavigationAction.current) {
                        navigationRef.current?.dispatch(getActionToReplay(blockedNavigationAction.current));
                        blockedNavigationAction.current = undefined;
                    } else {
                        navigationRef.current?.goBack();
                    }
                });
                settleDiscardPrompt(true);
            };
            runDiscardConfirmation(onConfirm, confirmNavigation, () => {
                blockedNavigationAction.current = undefined;
                settleDiscardPrompt(false);
            });
        });
    };

    usePreventRemove(shouldPreventRemove, ({data}: {data: {action: NavigationAction}}) => {
        // Let it through when the user already picked Discard for it in this or another guard's prompt, when there's nothing to lose,
        // or when it keeps the user in the flow
        if (isReplayingDiscardedNavigation() || !hasUnsavedChanges() || !shouldPromptFor(data.action)) {
            // The action delivered here carries react-navigation's visited-routes marker, so re-dispatching it skips this screen's prevention
            navigationRef.current?.dispatch(getActionToReplay(data.action));
            return;
        }
        if (isDiscardModalOpen.current) {
            return;
        }
        showDiscardModal(data.action);
    });

    // A tab-switch hardware back is an index-only TabRouter change that never fires `beforeRemove`, so intercept it here,
    // ahead of react-navigation's container handler (BackHandler runs listeners newest-first).
    useFocusEffect(() => {
        const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
            if (isDiscardModalOpen.current) {
                return true;
            }
            if (!hasUnsavedChanges()) {
                return false;
            }
            showDiscardModal();
            return true;
        });
        return () => subscription.remove();
    });

    return {suppressDiscardPrompt};
}

export default useDiscardChangesConfirmation;
