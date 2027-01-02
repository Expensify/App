/** Keep opacity ownership consistent between pending feedback and its descendants. */
import CONST from '@src/CONST';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';

function shouldApplyPendingOpacity(isOffline: boolean, pendingAction: PendingAction | null | undefined, hasErrors: boolean): boolean {
    const isOfflinePendingAction = isOffline && !!pendingAction;
    const isUpdateOrDeleteError = hasErrors && (pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
    const isAddError = hasErrors && pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;
    return (isOfflinePendingAction && !isUpdateOrDeleteError) || isAddError;
}

export default shouldApplyPendingOpacity;
