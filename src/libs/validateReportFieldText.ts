/** Shared text-field validation for the inline and standalone report field editors. */
import type {TranslationPaths} from '@src/languages/types';

import type {FieldList} from './Formula';

import {hasCircularReferences} from './Formula';
import StringUtils from './StringUtils';

function validateReportFieldText(value: string, fieldName: string, isRequired: boolean, fieldList?: FieldList): TranslationPaths | undefined {
    // Validate the single-line value that will be saved, including references split by line breaks.
    const normalizedValue = StringUtils.lineBreaksToSpaces(value).trim();
    if (hasCircularReferences(normalizedValue, fieldName, fieldList)) {
        return 'workspace.reportFields.circularReferenceError';
    }
    if (isRequired && !normalizedValue) {
        return 'common.error.fieldRequired';
    }
    return undefined;
}

export default validateReportFieldText;
