import {getNetSuiteCustomFieldMappingLabel} from '@libs/NetSuiteUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';

import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

describe('getNetSuiteCustomFieldMappingLabel', () => {
    beforeEach(() => {
        IntlStore.load(CONST.LOCALES.EN);
        return waitForBatchedUpdates();
    });

    it('returns the import type label for a saved mapping', () => {
        // Given a mapping saved as one of the import types
        // When the label is read
        const label = getNetSuiteCustomFieldMappingLabel(CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD, translateLocal);

        // Then it is the translated label of that import type
        expect(label).toBe(translateLocal('workspace.netsuite.import.importTypes.REPORT_FIELD.label'));
    });

    it('matches a lowercase mapping to its import type label', () => {
        // Given a mapping saved in lowercase, which the page matched without regard to case before this helper existed
        // When the label is read
        const label = getNetSuiteCustomFieldMappingLabel('tag', translateLocal);

        // Then it is still the translated Tags label
        expect(label).toBe(translateLocal('workspace.netsuite.import.importTypes.TAG.label'));
    });

    it('returns an unknown mapping as saved', () => {
        // Given a mapping that has no import type label
        // When the label is read
        const label = getNetSuiteCustomFieldMappingLabel('CUSTOM_VALUE', translateLocal);

        // Then the saved value is shown instead of a missing translation key
        expect(label).toBe('CUSTOM_VALUE');
    });

    it('returns an empty mapping as an empty value', () => {
        // Given an empty mapping, which the custom field types allow
        // When the label is read
        const label = getNetSuiteCustomFieldMappingLabel('', translateLocal);

        // Then the value stays empty instead of looking up a missing translation key
        expect(label).toBe('');
    });
});
