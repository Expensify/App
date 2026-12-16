import type * as OnyxCommon from '@src/types/onyx/OnyxCommon';
import type VacationDelegate from '@src/types/onyx/VacationDelegate';

import type {OnyxEntry} from 'react-native-onyx';

/**
 * Returns the vacation delegate errors worth showing, which means only those left behind once the change has settled.
 *
 * Errors can land while the optimistic `pendingAction` is still set, so gating on it keeps them from flashing a red brick road before the request finishes.
 * Every write that reports a real failure clears `pendingAction` alongside the errors,
 * which is what keeps genuine failures visible — a new one has to keep doing that.
 */
function getVacationDelegateErrors(vacationDelegate: OnyxEntry<VacationDelegate>): OnyxCommon.Errors | undefined {
    if (vacationDelegate?.pendingAction) {
        return undefined;
    }

    return vacationDelegate?.errors;
}

export default getVacationDelegateErrors;
