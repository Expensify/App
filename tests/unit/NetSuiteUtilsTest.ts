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
        // Given a custom segment saved with the REPORT_FIELD code, which is how the add and edit flows store the "Displayed as" choice
        // When the custom field view builds its "Displayed as" row, because users should read a label and not the stored code
        const label = getNetSuiteCustomFieldMappingLabel(CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD, translateLocal);

        // Then the row shows the same translated "Report fields" label as the picker so users can recognize their saved choice
        expect(label).toBe(translateLocal('workspace.netsuite.import.importTypes.REPORT_FIELD.label'));
    });

    it('matches a lowercase mapping to its import type label', () => {
        // Given a mapping saved in lowercase, because the view already matched the code without regard to case
        // When the custom field view builds its "Displayed as" row
        const label = getNetSuiteCustomFieldMappingLabel('tag', translateLocal);

        // Then the row still shows the translated Tags label, so moving the check out of the view keeps that matching
        expect(label).toBe(translateLocal('workspace.netsuite.import.importTypes.TAG.label'));
    });

    it('returns an unknown mapping as saved', () => {
        // Given a mapping the server could send that has no import type label
        // When the custom field view builds its "Displayed as" row
        const label = getNetSuiteCustomFieldMappingLabel('CUSTOM_VALUE', translateLocal);

        // Then the row shows the saved value, because looking up a missing translation key would throw in development and show the raw key elsewhere
        expect(label).toBe('CUSTOM_VALUE');
    });

    it('returns an empty mapping as an empty value', () => {
        // Given an empty mapping, which the custom field types allow
        // When the custom field view builds its "Displayed as" row
        const label = getNetSuiteCustomFieldMappingLabel('', translateLocal);

        // Then the row stays empty instead of looking up a missing translation key
        expect(label).toBe('');
    });
});
