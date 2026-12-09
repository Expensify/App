import type {OnyxFormDraftKey, OnyxFormKey} from '@src/ONYXKEYS';
import type * as OnyxCommon from '@src/types/onyx/OnyxCommon';

import type {NullishDeep, OnyxValue} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

function setIsLoading(formID: OnyxFormKey, isLoading: boolean) {
    Onyx.merge(formID, {isLoading});
}

function setErrors(formID: OnyxFormKey, errors: OnyxCommon.Errors) {
    Onyx.merge(formID, {errors});
}

function setErrorFields(formID: OnyxFormKey, errorFields: OnyxCommon.ErrorFields) {
    Onyx.merge(formID, {errorFields});
}

function clearErrors(formID: OnyxFormKey) {
    Onyx.merge(formID, {errors: null});
}

function clearErrorFields(formID: OnyxFormKey) {
    Onyx.merge(formID, {errorFields: null});
}

function setDraftValues(formID: OnyxFormKey, draftValues: NullishDeep<OnyxValue<OnyxFormDraftKey>>): Promise<void> {
    return Onyx.merge(`${formID}Draft`, draftValues ?? null);
}

function clearDraftValues(formID: OnyxFormKey) {
    Onyx.set(`${formID}Draft`, null);
}

/** Replaces the whole draft in one write, so a screen that opens in between never reads an empty draft */
function replaceDraftValues(formID: OnyxFormKey, draftValues: NonNullable<OnyxValue<OnyxFormDraftKey>>) {
    Onyx.set(`${formID}Draft`, draftValues);
}

export {clearDraftValues, clearErrorFields, clearErrors, replaceDraftValues, setDraftValues, setErrorFields, setErrors, setIsLoading};
