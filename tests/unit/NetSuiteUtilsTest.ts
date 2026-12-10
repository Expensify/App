import {getUpdatedNetSuiteCustomFieldRecords} from '@libs/NetSuiteUtils';

import CONST from '@src/CONST';
import type {NetSuiteCustomList, NetSuiteCustomSegment} from '@src/types/onyx/Policy';

const customSegments: NetSuiteCustomSegment[] = [
    {segmentName: 'Region', internalID: '101', scriptID: 'custcol_region', mapping: CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG},
    {segmentName: 'Project', internalID: '102', scriptID: 'custcol_project', mapping: CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD},
];

const customLists: NetSuiteCustomList[] = [{listName: 'Cost center', internalID: '201', transactionFieldID: 'custbody_cost_center', mapping: CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG}];

describe('getUpdatedNetSuiteCustomFieldRecords', () => {
    it('sets an edited text field on the record at the given index', () => {
        // Given a custom segment whose name is edited on the custom field edit page
        // When the records are updated with the new name
        const updatedRecords = getUpdatedNetSuiteCustomFieldRecords(customSegments, 0, 'segmentName', 'Sales region');

        // Then the segment at that index has the new name and keeps its other fields
        expect(updatedRecords.at(0)).toEqual({...customSegments.at(0), segmentName: 'Sales region'});
    });

    it('sets a mapping the mapping picker offers', () => {
        // Given a custom list whose mapping is changed with the mapping picker
        // When the records are updated with the report field mapping
        const updatedRecords = getUpdatedNetSuiteCustomFieldRecords(customLists, 0, 'mapping', CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD);

        // Then the list is now displayed as a report field
        expect(updatedRecords.at(0)?.mapping).toBe(CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD);
    });

    it.each([
        ['a mapping the picker does not offer', 'mapping', 'NOT_A_MAPPING'],
        ['a missing value', 'segmentName', undefined],
    ])('keeps the record unchanged for %s', (description, fieldName, newValue) => {
        // Given a value that is not a valid update for the field, which the record type does not allow
        // When the records are updated with it
        const updatedRecords = getUpdatedNetSuiteCustomFieldRecords(customSegments, 0, fieldName, newValue);

        // Then the record is unchanged, so the save sends the records as they were
        expect(updatedRecords).toEqual(customSegments);
    });

    it('leaves the other records untouched', () => {
        // Given two custom segments where only the second one is edited
        // When the records are updated at index 1
        const updatedRecords = getUpdatedNetSuiteCustomFieldRecords(customSegments, 1, 'internalID', '999');

        // Then the first segment is the same object, so nothing about it changes
        expect(updatedRecords.at(0)).toBe(customSegments.at(0));
        expect(updatedRecords.at(1)?.internalID).toBe('999');
    });
});
