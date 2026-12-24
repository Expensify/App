import Button from '@components/Button';
import {loadIllustration} from '@components/Icon/IllustrationLoader';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import {useSession} from '@components/OnyxListItemProvider';

import useConfirmModal from '@hooks/useConfirmModal';
import {useMemoizedLazyAsset} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {resumeGpsTrip as resumeGpsTripUtil} from '@libs/actions/GPSDraftDetails';
import {isTripStopped as isTripStoppedUtil, stopGpsTrip as stopGpsTripUtil} from '@libs/GPSDraftDetailsUtils';

import {BACKGROUND_LOCATION_TASK_OPTIONS, BACKGROUND_LOCATION_TRACKING_TASK_NAME} from '@pages/iou/request/step/IOURequestStepDistanceGPS/const';
import {startGpsTripNotification} from '@pages/iou/request/step/IOURequestStepDistanceGPS/GPSNotifications';
import startGpsTrip from '@pages/iou/request/step/IOURequestStepDistanceGPS/startGpsTrip';
import useBackgroundLocationPermissionsFlow from '@pages/iou/request/step/IOURequestStepDistanceGPS/useBackgroundLocationPermissionsFlow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {GPSPoint} from '@src/types/onyx/GpsDraftDetails';
import type {Unit} from '@src/types/onyx/Policy';

import {hasServicesEnabledAsync, startLocationUpdatesAsync} from 'expo-location';
import React, {useRef, useState} from 'react';
import {Linking, View} from 'react-native';

import GPSTooltip from './GPSTooltip';
import openSettings from './openSettings';

type ButtonsProps = {
    /** Function to call when user clicks next button after ending a trip */
    navigateToNextStep: () => Promise<void>;

    /** Function to call when there is an error starting GPS tracking */
    setShouldShowStartError: React.Dispatch<React.SetStateAction<boolean>>;

    /** Function to call when there is a permissions error */
    setShouldShowPermissionsError: React.Dispatch<React.SetStateAction<boolean>>;

    /** reportID of the ongoing GPS trip */
    reportID: string;

    /** Distance unit of the ongoing GPS trip */
    unit: Unit;

    /** Captured GPS points */
    gpsPoints: GPSPoint[][];
};

function GPSButtons({navigateToNextStep, setShouldShowStartError, setShouldShowPermissionsError, reportID, unit, gpsPoints}: ButtonsProps) {
    const {isOffline} = useNetwork();
    const session = useSession();
    const {showConfirmModal} = useConfirmModal();

    const {asset: ReceiptLocationMarker} = useMemoizedLazyAsset(() => loadIllustration('ReceiptLocationMarker'));
    const [gpsDraftDetails] = useOnyx(ONYXKEYS.GPS_DRAFT_DETAILS);
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    // The tooltip is centered on the button, so capping it to the button's width keeps it on screen in landscape
    const [startStopButtonWidth, setStartStopButtonWidth] = useState<number>();

    const isTripStopped = isTripStoppedUtil(gpsDraftDetails);

    // The prompts live on the global modal stack, which adds a new entry on every call. Two quick presses can both get
    // past the awaited services check before either prompt is up, so this keeps a second prompt from stacking on the first.
    const isPromptOpenRef = useRef(false);

    const showPrompt = (options: Parameters<typeof showConfirmModal>[0], onConfirm?: () => void) => {
        if (isPromptOpenRef.current) {
            return;
        }
        isPromptOpenRef.current = true;

        showConfirmModal(options).then((result) => {
            isPromptOpenRef.current = false;

            if (result.action !== ModalActions.CONFIRM) {
                return;
            }

            onConfirm?.();
        });
    };

    const showDisabledServicesModal = () => {
        showPrompt(
            {
                title: translate('gps.locationServicesRequiredModal.title'),
                prompt: translate('gps.locationServicesRequiredModal.prompt'),
                confirmText: translate('gps.locationServicesRequiredModal.confirm'),
                cancelText: translate('common.dismiss'),
                shouldReverseStackedButtons: true,
            },
            openSettings,
        );
    };

    const showLocationRequiredModal = () => {
        showPrompt(
            {
                title: translate('gps.locationRequiredModal.title'),
                prompt: translate('gps.locationRequiredModal.prompt'),
                confirmText: translate('common.settings'),
                cancelText: translate('common.dismiss'),
                iconSource: ReceiptLocationMarker,
                iconFill: false,
                iconWidth: 140,
                iconHeight: 120,
                shouldCenterIcon: true,
                shouldReverseStackedButtons: true,
            },
            () => {
                Linking.openSettings();
            },
        );
    };

    const showZeroDistanceModal = () => {
        showPrompt({
            title: translate('gps.zeroDistanceTripModal.title'),
            prompt: translate('gps.zeroDistanceTripModal.prompt'),
            confirmText: translate('common.buttonConfirm'),
            shouldShowCancelButton: false,
        });
    };

    // Returns true if location tracking was successfully initialized, false otherwise
    const initLocationTracking = async (): Promise<boolean> => {
        try {
            await startLocationUpdatesAsync(BACKGROUND_LOCATION_TRACKING_TASK_NAME, BACKGROUND_LOCATION_TASK_OPTIONS);
        } catch (error) {
            console.error('[GPS distance request] Failed to start location tracking', error);
            setShouldShowStartError(true);
            return false;
        }
        return true;
    };

    const startNewGpsTrip = async () => {
        try {
            await startGpsTrip({translate, reportID, unit, accountID: session?.accountID});
        } catch (error) {
            console.error('[GPS distance request] Failed to start location tracking', error);
            setShouldShowStartError(true);
        }
    };

    const resumeGpsTrip = async () => {
        const locationTrackingInitSuccessfully = await initLocationTracking();

        if (!locationTrackingInitSuccessfully) {
            return;
        }

        resumeGpsTripUtil(gpsDraftDetails);
        startGpsTripNotification(translate, reportID, unit, gpsDraftDetails?.distanceInMeters);
    };

    const startPermissionsFlow = useBackgroundLocationPermissionsFlow({
        // eslint-disable-next-line @typescript-eslint/no-misused-promises -- the flow starts the trip without awaiting it
        onGrant: isTripStopped ? resumeGpsTrip : startNewGpsTrip,
        onDeny: showLocationRequiredModal,
        onError: () => setShouldShowPermissionsError(true),
    });

    const checkSettingsAndPermissions = async () => {
        setShouldShowStartError(false);

        const hasLocationServicesEnabled = await hasServicesEnabledAsync();

        if (!hasLocationServicesEnabled) {
            showDisabledServicesModal();
            return;
        }

        startPermissionsFlow();
    };

    const stopGpsTrip = () => {
        stopGpsTripUtil(isOffline, gpsPoints);
    };

    const saveGpsTrip = () => {
        if (gpsDraftDetails?.distanceInMeters === 0) {
            showZeroDistanceModal();
            return;
        }

        navigateToNextStep();
    };

    return isTripStopped ? (
        <View style={[styles.gap2, styles.flexRow]}>
            <Button
                onPress={checkSettingsAndPermissions}
                size={CONST.BUTTON_SIZE.LARGE}
                style={[styles.flex1]}
                sentryLabel={CONST.SENTRY_LABEL.IOU_REQUEST_STEP.GPS_DISCARD_BUTTON}
            >
                <Button.KeyboardShortcut allowBubble />
                <Button.Text>{translate('gps.resume')}</Button.Text>
            </Button>
            <Button
                onPress={saveGpsTrip}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                size={CONST.BUTTON_SIZE.LARGE}
                style={[styles.flex1]}
                sentryLabel={CONST.SENTRY_LABEL.IOU_REQUEST_STEP.GPS_NEXT_BUTTON}
            >
                <Button.KeyboardShortcut allowBubble />
                <Button.Text>{translate('gps.save')}</Button.Text>
            </Button>
        </View>
    ) : (
        <GPSTooltip maxWidth={startStopButtonWidth}>
            <View>
                <Button
                    onLayout={(event) => setStartStopButtonWidth(event.nativeEvent.layout.width)}
                    onPress={gpsDraftDetails?.isTracking ? stopGpsTrip : checkSettingsAndPermissions}
                    variant={gpsDraftDetails?.isTracking ? undefined : CONST.BUTTON_VARIANT.SUCCESS}
                    size={CONST.BUTTON_SIZE.LARGE}
                    style={[styles.w100, styles.flexShrink0]}
                    sentryLabel={CONST.SENTRY_LABEL.IOU_REQUEST_STEP.GPS_START_STOP_BUTTON}
                >
                    <Button.KeyboardShortcut allowBubble />
                    <Button.Text>{gpsDraftDetails?.isTracking ? translate('gps.stop') : translate('gps.start')}</Button.Text>
                </Button>
            </View>
        </GPSTooltip>
    );
}

export default GPSButtons;
