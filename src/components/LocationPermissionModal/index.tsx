import {loadIllustration} from '@components/Icon/IllustrationLoader';
import {ModalActions} from '@components/Modal/Global/ModalContext';

import useConfirmModal from '@hooks/useConfirmModal';
import {useMemoizedLazyAsset} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import usePolling from '@hooks/usePolling';
import useThemeStyles from '@hooks/useThemeStyles';

import getPlatform from '@libs/getPlatform';

import {getLocationPermission, requestLocationPermission} from '@pages/iou/request/step/IOURequestStepScan/LocationPermission';

import {updateLastLocationPermissionPrompt} from '@userActions/IOU/MoneyRequest';

import CONST from '@src/CONST';

import {useEffect, useRef, useState} from 'react';
import {Linking} from 'react-native';
import {RESULTS} from 'react-native-permissions';

import type LocationPermissionModalProps from './types';

const isPermissionGranted = (status: string) => status === RESULTS.GRANTED || status === RESULTS.LIMITED;

function LocationPermissionModal({startPermissionFlow, resetPermissionFlow, onDeny, onGrant, shouldSkipUnavailablePermission = false}: LocationPermissionModalProps) {
    const [showModal, setShowModal] = useState(false);
    const isGrantedExternallyRef = useRef(false);
    const isModalActiveRef = useRef(false);
    const dismissedViaBackdropRef = useRef(false);
    const onGrantRef = useRef(onGrant);
    const onDenyRef = useRef(onDeny);
    const resetPermissionFlowRef = useRef(resetPermissionFlow);

    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {asset: ReceiptLocationMarker, isLoading: isLoadingIllustration} = useMemoizedLazyAsset(() => loadIllustration('ReceiptLocationMarker'));
    const {showConfirmModal, closeModal} = useConfirmModal();

    const isWeb = getPlatform() === CONST.PLATFORM.WEB;

    // Keep refs up to date
    useEffect(() => {
        onGrantRef.current = onGrant;
        onDenyRef.current = onDeny;
        resetPermissionFlowRef.current = resetPermissionFlow;
    }, [onGrant, onDeny, resetPermissionFlow]);

    const grantPermission = () => {
        isGrantedExternallyRef.current = true;
        setShowModal(false);
        onGrantRef.current();
    };

    const checkPermission = async () => {
        if (!isModalActiveRef.current) {
            return;
        }
        const status = await getLocationPermission();
        if (!isModalActiveRef.current || !isPermissionGranted(status) || isGrantedExternallyRef.current) {
            return;
        }
        grantPermission();
    };

    usePolling(checkPermission, CONST.TIMING.LOCATION_UPDATE_INTERVAL, showModal, CONST.TIMING.USE_DEBOUNCED_STATE_DELAY);

    useEffect(() => {
        if (!startPermissionFlow || isLoadingIllustration) {
            return;
        }

        let ignore = false;

        const closePrompt = () => {
            isModalActiveRef.current = false;
            setShowModal(false);
        };

        const abortPermissionFlow = () => {
            closePrompt();
            resetPermissionFlowRef.current();
        };

        const handlePermissionFlow = async () => {
            const status = await getLocationPermission();
            if (ignore) {
                return;
            }

            if (shouldSkipUnavailablePermission && status === RESULTS.UNAVAILABLE) {
                abortPermissionFlow();
                return;
            }

            if (isPermissionGranted(status)) {
                grantPermission();
                return;
            }

            const hasError = status === RESULTS.BLOCKED;
            isGrantedExternallyRef.current = false;
            setShowModal(true);
            isModalActiveRef.current = true;

            const locationErrorMessage = isWeb ? 'receipt.allowLocationFromSetting' : 'receipt.locationErrorMessage';
            const confirmText = !hasError ? translate('common.continue') : translate(isWeb ? 'common.buttonConfirm' : 'common.settings');

            const {action} = await showConfirmModal({
                shouldShowCancelButton: !(isWeb && hasError),
                confirmText,
                cancelText: translate('common.notNow'),
                promptStyles: [styles.textLabelSupportingEmptyValue, styles.mb4],
                title: translate(hasError ? 'receipt.locationErrorTitle' : 'receipt.locationAccessTitle'),
                titleContainerStyles: [styles.mt2, styles.mb0],
                titleStyles: [styles.textHeadline],
                iconSource: ReceiptLocationMarker,
                iconFill: false,
                iconWidth: 140,
                iconHeight: 120,
                shouldCenterIcon: true,
                shouldReverseStackedButtons: true,
                prompt: translate(hasError ? locationErrorMessage : 'receipt.locationAccessMessage'),
                shouldHideOnBackdropPress: true,
                onBackdropPress: () => {
                    dismissedViaBackdropRef.current = true;
                    // A grant picked up by the polling already reported the outcome, so the dismissal only closes the prompt.
                    if (isGrantedExternallyRef.current) {
                        closePrompt();
                        return;
                    }
                    abortPermissionFlow();
                },
                isConfirmLoading: false,
            });
            if (ignore) {
                return;
            }

            if (hasError) {
                updateLastLocationPermissionPrompt();
            }

            // Already handled by the visibility listener
            if (isGrantedExternallyRef.current) {
                if (action === ModalActions.CONFIRM) {
                    closeModal();
                }
                closePrompt();
                dismissedViaBackdropRef.current = false;
                return;
            }

            if (action !== ModalActions.CONFIRM) {
                closePrompt();
                // A backdrop tap just dismisses the prompt - it's not an explicit denial, unlike tapping "Not now".
                // The backdrop handler already aborted the flow, so there is nothing more to report.
                if (!dismissedViaBackdropRef.current) {
                    onDenyRef.current(true);
                }
                dismissedViaBackdropRef.current = false;
                return;
            }

            // When hasError (permission is blocked), close the modal and send the user to Settings.
            // We need to close modal manually since the modal is still open (due to isConfirmLoading)
            if (hasError && Linking.openSettings) {
                Linking.openSettings();
                closeModal();
                abortPermissionFlow();
                return;
            }

            // For the blocked/error case without a settings deep link, re-check permission in case the user
            // enabled it before continuing. Otherwise, actively request permission for the first-time prompt.
            const result = hasError ? await getLocationPermission() : await requestLocationPermission();
            if (ignore) {
                return;
            }

            if (isWeb) {
                const permissionStatus = await getLocationPermission();
                if (ignore) {
                    return;
                }
                // A location read can succeed without persistent permission, so both outcomes need the prompt window when the browser still reports prompt.
                if (permissionStatus === RESULTS.DENIED) {
                    updateLastLocationPermissionPrompt();
                }
            }

            closeModal();
            closePrompt();
            // Polling may have picked up the grant while the OS prompt was open, so the outcome is already reported.
            if (isGrantedExternallyRef.current) {
                return;
            }
            if (isPermissionGranted(result)) {
                grantPermission();
            } else {
                onDenyRef.current(false);
            }
        };

        handlePermissionFlow();

        return () => {
            ignore = true;
            // A backdrop dismissal of a previous flow can end via cleanup before its promise resolves, leaving the flag set.
            dismissedViaBackdropRef.current = false;
            setShowModal(false);
            if (!isModalActiveRef.current) {
                return;
            }
            isModalActiveRef.current = false;
            closeModal();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- We only want to run this effect when startPermissionFlow changes, or once the prompt illustration settles
    }, [startPermissionFlow, isLoadingIllustration]);

    return null;
}

export default LocationPermissionModal;
