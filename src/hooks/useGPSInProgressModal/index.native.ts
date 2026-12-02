import {ModalActions} from '@components/Modal/Global/ModalContext';

import useConfirmModal from '@hooks/useConfirmModal';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';

import {closeReactNativeApp} from '@libs/actions/HybridApp';
import {setIsGPSInProgressModalOpen} from '@libs/actions/isGPSInProgressModalOpen';
import {getGpsPoints, stopGpsTrip} from '@libs/GPSDraftDetailsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect, useEffectEvent, useRef, useState} from 'react';

const GPS_IN_PROGRESS_MODAL_ID = 'gpsInProgress';

/**
 * Pushes the "a trip is in progress" prompt onto the global modal stack.
 *
 * The prompt is asked for by `closeReactNativeApp`, a non-React action that cannot call a hook, so the Onyx flag stays
 * as the cross-boundary trigger and this hook consumes it when presenting the modal.
 */
function useGPSInProgressModal() {
    const [isGPSInProgressModalOpen] = useOnyx(ONYXKEYS.IS_GPS_IN_PROGRESS_MODAL_OPEN);
    const [gpsDraftDetails] = useOnyx(ONYXKEYS.GPS_DRAFT_DETAILS);
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {showConfirmModal, closeModalByID} = useConfirmModal();

    // Keeps a re-render from stacking a second prompt on top of the one that is already open.
    const isPromptShownRef = useRef(false);
    const [sessionDismissalCount, setSessionDismissalCount] = useState(0);

    // Set when the unmount cleanup below took the prompt down, so the handler knows the user never answered.
    const hasAutoClosedPromptRef = useRef(false);
    const closeModalByIDRef = useRef(closeModalByID);
    useEffect(() => {
        closeModalByIDRef.current = closeModalByID;
    });

    // The prompt lives on the app-level modal stack, which outlives AuthScreens. Take it down when the session ends
    // (logout, expiry) so it does not stay over the public screens and stop the trip / switch apps once answered there.
    useEffect(
        () => () => {
            if (!isPromptShownRef.current) {
                return;
            }
            hasAutoClosedPromptRef.current = true;
            closeModalByIDRef.current(GPS_IN_PROGRESS_MODAL_ID);
        },
        [],
    );

    // The trip keeps recording points while the prompt is open, so what gets submitted has to be read when the user
    // answers rather than when the prompt is shown. Reading the render-time values inside the handler below would
    // submit the trip as it stood at show time, which is a truncated trip.
    const gpsDraftDetailsRef = useRef(gpsDraftDetails);
    const isOfflineRef = useRef(isOffline);

    const showGPSInProgressModal = useEffectEvent(() => {
        if (!isGPSInProgressModalOpen || isPromptShownRef.current) {
            return;
        }
        isPromptShownRef.current = true;
        // Consume the request now so a session dismissal cannot leave it set for the next account.
        setIsGPSInProgressModalOpen(false);

        showConfirmModal({
            id: GPS_IN_PROGRESS_MODAL_ID,
            settleOnSessionChange: true,
            title: translate('gps.switchToODWarningTripInProgress.title'),
            prompt: translate('gps.switchToODWarningTripInProgress.prompt'),
            confirmText: translate('gps.switchToODWarningTripInProgress.confirm'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        }).then(async (result) => {
            isPromptShownRef.current = false;

            if (result.action === ModalActions.DISMISS) {
                hasAutoClosedPromptRef.current = false;
                // The outgoing request was consumed on presentation; only a fresh request can still be pending.
                setSessionDismissalCount((count) => count + 1);
                return;
            }

            if (hasAutoClosedPromptRef.current) {
                hasAutoClosedPromptRef.current = false;
                return;
            }

            if (result.action !== ModalActions.CONFIRM) {
                return;
            }

            await stopGpsTrip(isOfflineRef.current, getGpsPoints(gpsDraftDetailsRef.current));
            closeReactNativeApp({shouldSetNVP: true, isTrackingGPS: false, shouldIgnoreTryNewDotLoading: true});
        });
    });

    useEffect(() => {
        gpsDraftDetailsRef.current = gpsDraftDetails;
        isOfflineRef.current = isOffline;
        showGPSInProgressModal();
    }, [gpsDraftDetails, isGPSInProgressModalOpen, isOffline, sessionDismissalCount]);
}

export default useGPSInProgressModal;
