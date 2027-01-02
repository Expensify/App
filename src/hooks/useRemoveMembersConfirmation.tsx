/**
 * Confirms removing workspace members. Where outstanding Expensify Card expenses can block a removal, the confirmation
 * stays open until the server responds, then asks whether to submit the blocked members' expenses and remove them.
 */
import {ModalActions} from '@components/Modal/Global/ModalContext';
import RenderHTML from '@components/RenderHTML';

import {clearBlockedMemberRemoval, removeMembers} from '@libs/actions/Policy/Member';
import Navigation from '@libs/Navigation/Navigation';
import {getDisplayNameForParticipant} from '@libs/ReportUtils';
import {buildQueryStringFromFilterFormValues} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';
import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';

import useConfirmModal from './useConfirmModal';
import useEnvironment from './useEnvironment';
import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import usePrevious from './usePrevious';
import useThemeStyles from './useThemeStyles';

const REMOVE_MEMBERS_MODAL_ID = 'removeWorkspaceMembers';
const SUBMIT_AND_REMOVE_MODAL_ID = 'submitAndRemoveWorkspaceMembers';

type RemoveMembersConfirmationOptions = Omit<
    Parameters<ReturnType<typeof useConfirmModal>['showConfirmModal']>[0],
    'id' | 'isConfirmLoading' | 'shouldPreventDismissWhileLoading' | 'shouldDisableConfirmButtonWhenOffline'
>;

type RemoveMembersConfirmationCallbacks = {
    /** Where Expensify Card expenses can block the removal, this waits for the server's response */
    onMembersRemoved?: (removedEmails: string[]) => void;
};

function useRemoveMembersConfirmation(policy: OnyxEntry<Policy>, policyMemberEmailsToAccountIDs: Record<string, number>, {onMembersRemoved}: RemoveMembersConfirmationCallbacks = {}) {
    const {translate, formatPhoneNumber} = useLocalize();
    const styles = useThemeStyles();
    const {environmentURL} = useEnvironment();
    const {showConfirmModal, closeModal, closeModalByID} = useConfirmModal();
    const [isRemovingMembers] = useOnyx(ONYXKEYS.RAM_ONLY_IS_REMOVING_WORKSPACE_MEMBERS);
    const [blockedMemberRemoval] = useOnyx(ONYXKEYS.BLOCKED_MEMBER_REMOVAL);
    const wasRemovingMembers = usePrevious(isRemovingMembers);

    // The modal that stays open with a spinner until the server responds
    const waitingModalIDRef = useRef<string | undefined>(undefined);
    const pendingRemovalEmailsRef = useRef<string[]>([]);
    const pendingOnMembersRemovedRef = useRef<RemoveMembersConfirmationCallbacks['onMembersRemoved']>(undefined);
    const latestOnMembersRemovedRef = useRef(onMembersRemoved);

    useEffect(() => {
        latestOnMembersRemovedRef.current = onMembersRemoved;
    }, [onMembersRemoved]);

    const canRemovalBeBlocked = !!policy?.areExpensifyCardsEnabled;

    const showSubmitAndRemoveConfirmation = async (blockedEmails: string[]) => {
        const blockedAccountIDs = blockedEmails.map((email) => policyMemberEmailsToAccountIDs[email]).filter((accountID) => accountID !== undefined);
        const expensesRoute = ROUTES.SEARCH_ROOT.getRoute({
            query: buildQueryStringFromFilterFormValues({
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                status: [CONST.SEARCH.STATUS.EXPENSE.UNREPORTED, CONST.SEARCH.STATUS.EXPENSE.DRAFTS],
                expenseType: [CONST.SEARCH.TRANSACTION_TYPE.CARD],
                from: blockedAccountIDs.map(String),
                policyID: policy?.id ? [policy.id] : [],
            }),
            searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES,
        });
        const memberName = Str.htmlEncode(getDisplayNameForParticipant({accountID: blockedAccountIDs.at(0), formatPhoneNumber, hiddenTranslation: translate('common.hidden')}));

        const openBlockingExpenses = () => {
            closeModal();
            Navigation.navigate(expensesRoute);
        };

        const {action} = await showConfirmModal({
            title: translate('workspace.people.removeMembersTitle', {count: blockedEmails.length}),
            prompt: (
                <View style={[styles.renderHTML, styles.flexRow]}>
                    <RenderHTML
                        html={translate('workspace.people.submitAndRemovePrompt', {count: blockedEmails.length, memberName, expensesLink: `${environmentURL}/${expensesRoute}`})}
                        onLinkPress={openBlockingExpenses}
                    />
                </View>
            ),
            confirmText: translate('workspace.people.submitAndRemove'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
            id: SUBMIT_AND_REMOVE_MODAL_ID,
            shouldDisableConfirmButtonWhenOffline: true,
            // Keeps the modal open with a spinner after it's confirmed, until the server responds
            isConfirmLoading: false,
            shouldPreventDismissWhileLoading: true,
        });
        clearBlockedMemberRemoval();
        if (action !== ModalActions.CONFIRM) {
            return;
        }
        waitingModalIDRef.current = SUBMIT_AND_REMOVE_MODAL_ID;
        pendingRemovalEmailsRef.current = blockedEmails;
        // The workflows can change while the admin decides, so this uses the latest callback instead of the one from when the modal opened
        pendingOnMembersRemovedRef.current = latestOnMembersRemovedRef.current;
        removeMembers(policy, blockedEmails, policyMemberEmailsToAccountIDs, true);
    };

    useEffect(() => {
        if (!wasRemovingMembers || isRemovingMembers || pendingRemovalEmailsRef.current.length === 0) {
            return;
        }
        // Members still in the employee list are the ones the server couldn't remove
        const removedEmails = pendingRemovalEmailsRef.current.filter((email) => !policy?.employeeList?.[email]);
        const onPendingMembersRemoved = pendingOnMembersRemovedRef.current;
        pendingRemovalEmailsRef.current = [];
        pendingOnMembersRemovedRef.current = undefined;
        if (removedEmails.length > 0) {
            onPendingMembersRemoved?.(removedEmails);
        }

        const waitingModalID = waitingModalIDRef.current;
        waitingModalIDRef.current = undefined;
        if (!waitingModalID) {
            return;
        }
        closeModalByID(waitingModalID);

        // Only the Remove modal follows up, since "Submit and remove?" already submitted the expenses that block the removal
        if (waitingModalID !== REMOVE_MEMBERS_MODAL_ID) {
            return;
        }
        const blockedEmails = blockedMemberRemoval?.policyID === policy?.id ? (blockedMemberRemoval?.emails ?? []) : [];
        if (blockedEmails.length > 0) {
            showSubmitAndRemoveConfirmation(blockedEmails);
        }
    }, [
        isRemovingMembers,
        wasRemovingMembers,
        blockedMemberRemoval?.policyID,
        blockedMemberRemoval?.emails,
        policy?.id,
        policy?.employeeList,
        closeModalByID,
        showSubmitAndRemoveConfirmation,
    ]);

    /**
     * Shows the confirmation to remove members
     */
    const confirmRemoveMembers = async (options: RemoveMembersConfirmationOptions, memberEmails: string[], removeSelectedMembers: () => void) => {
        const {action} = await showConfirmModal({
            ...options,
            id: REMOVE_MEMBERS_MODAL_ID,
            shouldDisableConfirmButtonWhenOffline: true,
            // Keeps the Remove modal open with a spinner after it's confirmed, until the server responds
            isConfirmLoading: canRemovalBeBlocked ? false : undefined,
            shouldPreventDismissWhileLoading: true,
        });
        if (action !== ModalActions.CONFIRM) {
            return;
        }
        if (!canRemovalBeBlocked) {
            onMembersRemoved?.(memberEmails);
            removeSelectedMembers();
            return;
        }
        waitingModalIDRef.current = REMOVE_MEMBERS_MODAL_ID;
        pendingRemovalEmailsRef.current = memberEmails;
        // Kept from before the removal, since the workspace will have changed by the time the server responds
        pendingOnMembersRemovedRef.current = onMembersRemoved;
        removeSelectedMembers();
    };

    return confirmRemoveMembers;
}

export default useRemoveMembersConfirmation;
export {REMOVE_MEMBERS_MODAL_ID, SUBMIT_AND_REMOVE_MODAL_ID};
