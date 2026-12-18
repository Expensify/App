/** Keep opacity ownership consistent between pending feedback and its descendants. */
import CONST from '@src/CONST';
import type {Report} from '@src/types/onyx';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';
import {isEmptyValueObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

function shouldApplyPendingOpacity(isOffline: boolean, pendingAction: PendingAction | null | undefined, hasErrors: boolean): boolean {
    const isOfflinePendingAction = isOffline && !!pendingAction;
    const isUpdateOrDeleteError = hasErrors && (pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
    const isAddError = hasErrors && pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;
    return (isOfflinePendingAction && !isUpdateOrDeleteError) || isAddError;
}

function shouldReportApplyPendingOpacity(report: OnyxEntry<Report>, isOffline: boolean): boolean {
    // Match the action and error precedence of the ReportScreen feedback ancestor.
    const pendingAction = report?.pendingFields?.createReport ?? report?.pendingFields?.reportName;
    const errors = report?.errorFields?.createReport ?? report?.errors;
    return shouldApplyPendingOpacity(isOffline, pendingAction, !isEmptyValueObject(errors ?? {}));
}

export {shouldApplyPendingOpacity, shouldReportApplyPendingOpacity};
