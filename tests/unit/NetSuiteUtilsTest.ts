import {getNetSuiteCustomFieldUpdate} from '@libs/NetSuiteUtils';

import CONST from '@src/CONST';

describe('getNetSuiteCustomFieldUpdate', () => {
    it('sets an edited text field', () => {
        // Given a custom segment name edited on the custom field edit page
        // When the change for the new name is built
        const update = getNetSuiteCustomFieldUpdate('segmentName', 'Sales region');

        // Then the change sets only that field to the entered text
        expect(update).toEqual({segmentName: 'Sales region'});
    });

    it.each([CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG, CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD])('sets the %s mapping the mapping picker offers', (mapping) => {
        // Given a mapping chosen with the mapping picker, which offers only Tags and Report fields
        // When the change for the mapping is built
        const update = getNetSuiteCustomFieldUpdate('mapping', mapping);

        // Then the change sets the mapping, so the field is imported that way
        expect(update).toEqual({mapping});
    });

    it.each([
        ['a mapping the picker does not offer', 'mapping', 'NOT_A_MAPPING'],
        ['a missing value', 'segmentName', undefined],
    ])('gives no change for %s', (description, fieldName, newValue) => {
        // Given a value that is not a valid update for the field, which the record type does not allow
        // When the change is built
        const update = getNetSuiteCustomFieldUpdate(fieldName, newValue);

        // Then there is no change, so the save sends the record as it was
        expect(update).toBeUndefined();
    });
});
