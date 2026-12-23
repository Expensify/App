/**
 * Starts a new GPS trip once location access is granted. Rejects when tracking cannot start.
 */
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import {initGpsDraft} from '@libs/actions/GPSDraftDetails';

import type {Unit} from '@src/types/onyx/Policy';

import {startLocationUpdatesAsync} from 'expo-location';

import {BACKGROUND_LOCATION_TASK_OPTIONS, BACKGROUND_LOCATION_TRACKING_TASK_NAME} from './const';
import {startGpsTripNotification} from './GPSNotifications';

type StartGpsTripParams = {
    translate: LocalizedTranslate;
    reportID: string;
    unit: Unit;
    accountID: number | undefined;
};

async function startGpsTrip({translate, reportID, unit, accountID}: StartGpsTripParams) {
    await startLocationUpdatesAsync(BACKGROUND_LOCATION_TRACKING_TASK_NAME, BACKGROUND_LOCATION_TASK_OPTIONS);
    initGpsDraft(reportID, unit, accountID);
    startGpsTripNotification(translate, reportID, unit);
}

export default startGpsTrip;
