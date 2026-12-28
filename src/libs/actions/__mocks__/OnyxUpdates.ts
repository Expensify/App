import type * as OnyxUpdatesImport from '@userActions/OnyxUpdates';

import ONYXKEYS from '@src/ONYXKEYS';
import type {OnyxUpdatesFromServer, Response} from '@src/types/onyx';

import type {OnyxKey} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

jest.mock('@libs/actions/OnyxUpdateManager/utils/applyUpdates');

const OnyxUpdatesImplementation = jest.requireActual<typeof OnyxUpdatesImport>('@libs/actions/OnyxUpdates');
const {
    doesClientNeedToBeUpdated,
    getEffectiveLastUpdateID,
    getPersistedLastUpdateID,
    hasRequestOnyxData,
    saveUpdateInformation,
    writeOnyxDataWithResponseFailures,
    INTERNAL_DO_NOT_USE_applyHTTPSOnyxUpdates: applyHTTPSOnyxUpdates,
} = OnyxUpdatesImplementation;

type OnyxUpdatesMock<TKey extends OnyxKey> = typeof OnyxUpdatesImport & {
    apply: jest.Mock<Promise<Response<TKey> | void>, [OnyxUpdatesFromServer<TKey>]>;
};

let lastUpdateIDAppliedToClient: number | undefined = 0;
// Use connectWithoutView because this is a mock for testing and does not involve any UI updates.
Onyx.connectWithoutView({
    key: ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT,
    callback: (val) => (lastUpdateIDAppliedToClient = val),
});

const apply = jest.fn(<TKey extends OnyxKey>({lastUpdateID, request, response}: OnyxUpdatesFromServer<TKey>): Promise<void | Response<TKey>> | undefined => {
    if (lastUpdateID && (lastUpdateIDAppliedToClient === undefined || Number(lastUpdateID) > lastUpdateIDAppliedToClient)) {
        Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, Number(lastUpdateID));
    }

    if (request && response) {
        return applyHTTPSOnyxUpdates(request, response, Number(lastUpdateID)).then(() => undefined);
    }

    return Promise.resolve();
});

export {
    // Mocks
    apply,

    // Actual OnyxUpdates implementation
    doesClientNeedToBeUpdated,
    getEffectiveLastUpdateID,
    getPersistedLastUpdateID,
    hasRequestOnyxData,
    saveUpdateInformation,
    writeOnyxDataWithResponseFailures,
};

type ManualOnyxUpdateCheckIds = OnyxUpdatesImport.ManualOnyxUpdateCheckIds;
export type {ManualOnyxUpdateCheckIds};
export type {OnyxUpdatesMock};
