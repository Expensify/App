/**
 * Reads a sub-step form field by its runtime input ID, as a string ('' when the field is missing or not a string).
 */
import type {FormOnyxValues} from '@components/Form/types';

import type {OnyxFormValuesMapping} from '@src/ONYXKEYS';

function getStringFormValue<TFormID extends keyof OnyxFormValuesMapping>(values: FormOnyxValues<TFormID>, fieldID?: string): string {
    if (!fieldID) {
        return '';
    }

    const formValues: Record<string, unknown> = values;
    const value = formValues[fieldID];
    return typeof value === 'string' ? value : '';
}

export default getStringFormValue;
