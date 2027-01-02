import useConfirmModal from '@hooks/useConfirmModal';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';

import {close} from '@libs/actions/Modal';
import {getUpcomingHotelStaysForDefaultWorkspaceChange} from '@libs/actions/Travel';
import {rand64} from '@libs/NumberUtils';

import {setNameValuePair} from '@userActions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {hasOpenTravelCardSelector} from '@src/selectors/Card';
import {policyNameSelector} from '@src/selectors/Policy';

import {useEffect, useRef, useState} from 'react';

/**
 * Changes the default workspace, first warning about the upcoming hotel stays on the Expensify Travel Card the change
 * would deactivate. It's mounted while one change is in progress, so a second tap can't start another.
 */
import {ModalActions} from './Modal/Global/ModalContext';

type SetDefaultWorkspaceFlowProps = {
    /** ID of the workspace becoming the default */
    policyID: string;

    /** Called once the default workspace has changed */
    onChanged?: () => void;

    /** Called when the flow is finished or abandoned, so the parent can unmount this component */
    onDismiss: () => void;
};

function SetDefaultWorkspaceFlow({policyID, onChanged, onDismiss}: SetDefaultWorkspaceFlowProps) {
    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const {isOffline} = useNetwork();
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const [activePolicyName] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${activePolicyID}`, {selector: policyNameSelector});
    const [hasOpenTravelCard] = useOnyx(ONYXKEYS.CARD_LIST, {selector: hasOpenTravelCardSelector});
    const [checkID] = useState(rand64);
    const [upcomingHotelStays] = useOnyx(`${ONYXKEYS.COLLECTION.UPCOMING_HOTEL_STAYS_FOR_DEFAULT_WORKSPACE_CHANGE}${policyID}`);
    const isAnswered = upcomingHotelStays?.checkID === checkID && !upcomingHotelStays.isLoading;

    const startingActivePolicyIDRef = useRef(activePolicyID);
    const hasStartedRef = useRef(false);
    const hasHandledAnswerRef = useRef(false);

    // The global confirmation can outlive this flow, but its parent callbacks must not run after unmount.
    const isMountedRef = useRef(false);
    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    const dismiss = () => {
        if (!isMountedRef.current) {
            return;
        }
        onDismiss();
    };

    const changeDefaultWorkspace = (currentActivePolicyID: string | undefined) => {
        // A later change already made another workspace the default, so this older one is dropped.
        if (currentActivePolicyID !== startingActivePolicyIDRef.current) {
            return;
        }
        // eslint-disable-next-line rulesdir/no-default-id-values -- without a default workspace there's nothing to restore if the change fails
        setNameValuePair(ONYXKEYS.NVP_ACTIVE_POLICY_ID, policyID, currentActivePolicyID ?? '');
        if (isMountedRef.current) {
            onChanged?.();
        }
    };

    useEffect(() => {
        if (hasStartedRef.current) {
            return;
        }
        hasStartedRef.current = true;

        // Offline, the count can't be fetched, and the card only changes once the change reaches the server.
        if (hasOpenTravelCard && !isOffline) {
            getUpcomingHotelStaysForDefaultWorkspaceChange(policyID, checkID);
            return;
        }
        changeDefaultWorkspace(activePolicyID);
        dismiss();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- run only on mount, re-running would start another change
    }, []);

    useEffect(() => {
        if (!isAnswered || hasHandledAnswerRef.current) {
            return;
        }
        hasHandledAnswerRef.current = true;

        const upcomingHotelStayCount = upcomingHotelStays?.upcomingHotelStayCount;
        if (upcomingHotelStayCount === 0) {
            changeDefaultWorkspace(activePolicyID);
            dismiss();
            return;
        }

        // The server always sends a count, so it's missing only when the check failed.
        const workspaceName = activePolicyName ?? '';
        const prompt =
            upcomingHotelStayCount === undefined
                ? translate('workspace.common.changeDefaultWorkspace.upcomingReservations', {workspaceName})
                : translate('workspace.common.changeDefaultWorkspace.upcomingHotelStays', {count: upcomingHotelStayCount, workspaceName});

        // Closes the bulk actions menu, if it's still open, before showing the confirmation.
        close(() => {
            showConfirmModal({
                title: translate('workspace.common.changeDefaultWorkspace.title'),
                prompt,
                shouldEnablePromptScroll: true,
                confirmText: translate('workspace.common.changeDefaultWorkspace.confirm'),
                cancelText: translate('common.cancel'),
                buttonVariant: CONST.BUTTON_VARIANT.DANGER,
            }).then((result) => {
                if (result.action === ModalActions.CONFIRM) {
                    changeDefaultWorkspace(activePolicyID);
                }
                dismiss();
            });
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- run once, when this flow's own count lands
    }, [isAnswered]);

    return null;
}

export default SetDefaultWorkspaceFlow;
