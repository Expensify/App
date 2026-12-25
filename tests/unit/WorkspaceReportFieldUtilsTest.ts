import {
    getExistingReportFieldByName,
    getPreservedListFieldOptions,
    getUnsupportedReportFieldFormulaParts,
    hasFormulaPartsInInitialValue,
    isReportFieldImportedFromIntegration,
} from '@libs/WorkspaceReportFieldUtils';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {ConnectionName, PolicyReportField} from '@src/types/onyx/Policy';

import createMock from '../utils/createMock';

describe('WorkspaceReportFieldUtils.hasFormulaPartsInInitialValue', () => {
    it('returns true for recognized formula tokens', () => {
        const truthyCases = [
            '{report:id}',
            'prefix {report:type} suffix',
            'Report created on {report:created}',
            'User email {user:email}',
            'Formatted date {report:created:yyyy-MM-dd}',
            'Field value {field:customField}',
        ];

        for (const value of truthyCases) {
            expect(hasFormulaPartsInInitialValue(value)).toBe(true);
        }
    });

    it('returns false for plain text and non-formula braces', () => {
        const falsyCases = [
            '',
            'plain text',
            '{}',
            '{ not a formula }',
            '{foo}',
            '{abc:def}',
            // escaped braces should not be treated as formula
            '\\{report:id\\}',
        ];

        for (const value of falsyCases) {
            expect(hasFormulaPartsInInitialValue(value)).toBe(false);
        }
    });

    it('handles multiple parts and mixed content correctly', () => {
        expect(hasFormulaPartsInInitialValue('{report:id}{report:type}')).toBe(true);
        expect(hasFormulaPartsInInitialValue('text {abc} text')).toBe(false);
        expect(hasFormulaPartsInInitialValue('text {user:email|frontPart} text')).toBe(true);
    });
});

describe('WorkspaceReportFieldUtils.getUnsupportedReportFieldFormulaParts', () => {
    it('returns empty array for empty or non-string input', () => {
        expect(getUnsupportedReportFieldFormulaParts()).toEqual([]);
        expect(getUnsupportedReportFieldFormulaParts('')).toEqual([]);
    });

    it('returns unsupported report tokens like {report:i}', () => {
        expect(getUnsupportedReportFieldFormulaParts('{report:i}')).toEqual(['{report:i}']);
        expect(getUnsupportedReportFieldFormulaParts('prefix {report:i} suffix')).toEqual(['{report:i}']);
    });

    it('returns empty array for supported report tokens', () => {
        expect(getUnsupportedReportFieldFormulaParts('{report:id}')).toEqual([]);
        expect(getUnsupportedReportFieldFormulaParts('{report:oldID}')).toEqual([]);
        expect(getUnsupportedReportFieldFormulaParts('{report:title}')).toEqual([]);
        expect(getUnsupportedReportFieldFormulaParts('{report:status}')).toEqual([]);
        expect(getUnsupportedReportFieldFormulaParts('{report:displaystatus}')).toEqual([]);
        expect(getUnsupportedReportFieldFormulaParts('{report:approve:date}')).toEqual([]);
        expect(getUnsupportedReportFieldFormulaParts('{report:submit:from}')).toEqual([]);
        expect(getUnsupportedReportFieldFormulaParts('{report:submit:to}')).toEqual([]);
        expect(getUnsupportedReportFieldFormulaParts('{report:submit:from:firstname}')).toEqual([]);
        expect(getUnsupportedReportFieldFormulaParts('{report:autoreporting:start}')).toEqual([]);
    });

    it('returns only unsupported parts in mixed formulas', () => {
        expect(getUnsupportedReportFieldFormulaParts('Hello {report:id} and {report:invalid}')).toEqual(['{report:invalid}']);
        expect(getUnsupportedReportFieldFormulaParts('{report:i} {report:unknown}')).toEqual(['{report:i}', '{report:unknown}']);
    });

    it('ignores non-report parts (field, user, freetext)', () => {
        expect(getUnsupportedReportFieldFormulaParts('{field:myField}')).toEqual([]);
        expect(getUnsupportedReportFieldFormulaParts('plain text')).toEqual([]);
    });

    it('rejects invalid submit and autoreporting subfields', () => {
        expect(getUnsupportedReportFieldFormulaParts('{report:submit:invalid}')).toEqual(['{report:submit:invalid}']);
        expect(getUnsupportedReportFieldFormulaParts('{report:autoreporting:invalid}')).toEqual(['{report:autoreporting:invalid}']);
        expect(getUnsupportedReportFieldFormulaParts('{report:approve:invalid}')).toEqual(['{report:approve:invalid}']);
    });
});

describe('WorkspaceReportFieldUtils.getExistingReportFieldByName', () => {
    const invoiceField = createMock<PolicyReportField>({name: 'Field1', type: 'text', target: CONST.REPORT_FIELD_TARGETS.INVOICE});
    const expenseField = createMock<PolicyReportField>({name: 'Field2', type: 'text', target: CONST.REPORT_FIELD_TARGETS.EXPENSE});
    const fieldList: Record<string, PolicyReportField> = {
        invoiceField,
        expenseField,
    };

    it('should return undefined when field name does not exist', () => {
        expect(getExistingReportFieldByName(fieldList, 'Field3')).toBeUndefined();
    });

    it('should return the matching report field case-insensitively', () => {
        expect(getExistingReportFieldByName(fieldList, 'field1')).toEqual(invoiceField);
        expect(getExistingReportFieldByName(fieldList, 'FIELD2')).toEqual(expenseField);
    });

    it('should filter by expectedTarget when provided', () => {
        expect(getExistingReportFieldByName(fieldList, 'Field1', CONST.REPORT_FIELD_TARGETS.EXPENSE)).toBeUndefined();
        expect(getExistingReportFieldByName(fieldList, 'Field1', CONST.REPORT_FIELD_TARGETS.INVOICE)).toEqual(invoiceField);
    });
});

describe('WorkspaceReportFieldUtils.isReportFieldImportedFromIntegration', () => {
    const reportFieldWithOrigin = (origin: string | undefined) => createMock<PolicyReportField>({name: 'Field', type: 'text', origin});
    const policyConnectedTo = (...connectionNames: ConnectionName[]) => createMock<Policy>({connections: Object.fromEntries(connectionNames.map((connectionName) => [connectionName, {}]))});

    it('should return true for every origin an accounting integration stamps while that integration is connected', () => {
        for (const connectionName of CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES) {
            expect(isReportFieldImportedFromIntegration(reportFieldWithOrigin(CONST.POLICY.CONNECTIONS.REPORT_FIELD_ORIGIN[connectionName]), policyConnectedTo(connectionName))).toBe(true);
        }
    });

    it('should return false once the integration that stamped the origin is no longer connected', () => {
        const netSuiteField = reportFieldWithOrigin(CONST.POLICY.CONNECTIONS.REPORT_FIELD_ORIGIN[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]);

        // The workspace disconnected accounting entirely.
        expect(isReportFieldImportedFromIntegration(netSuiteField, policyConnectedTo())).toBe(false);
        expect(isReportFieldImportedFromIntegration(netSuiteField, undefined)).toBe(false);

        // The workspace swapped NetSuite out for a different integration, so the leftover NetSuite field is no longer imported.
        expect(isReportFieldImportedFromIntegration(netSuiteField, policyConnectedTo(CONST.POLICY.CONNECTIONS.NAME.QBO))).toBe(false);
    });

    it('should return false for a connection name that is not the stamped origin', () => {
        // The backend stamps `qbo`/`qbd`/`dualentry`, not the connection names, so these must not match.
        const connectedPolicy = policyConnectedTo(CONST.POLICY.CONNECTIONS.NAME.QBO, CONST.POLICY.CONNECTIONS.NAME.QBD, CONST.POLICY.CONNECTIONS.NAME.DUALENTRY);

        expect(isReportFieldImportedFromIntegration(reportFieldWithOrigin(CONST.POLICY.CONNECTIONS.NAME.QBO), connectedPolicy)).toBe(false);
        expect(isReportFieldImportedFromIntegration(reportFieldWithOrigin(CONST.POLICY.CONNECTIONS.NAME.QBD), connectedPolicy)).toBe(false);
        expect(isReportFieldImportedFromIntegration(reportFieldWithOrigin(CONST.POLICY.CONNECTIONS.NAME.DUALENTRY), connectedPolicy)).toBe(false);
    });

    it('should return false for a manually-created field, an origin from a non-integration automated action, or no field', () => {
        const connectedPolicy = policyConnectedTo(CONST.POLICY.CONNECTIONS.NAME.NETSUITE);

        expect(isReportFieldImportedFromIntegration(reportFieldWithOrigin(undefined), connectedPolicy)).toBe(false);
        expect(isReportFieldImportedFromIntegration(reportFieldWithOrigin(''), connectedPolicy)).toBe(false);
        expect(isReportFieldImportedFromIntegration(reportFieldWithOrigin('automatedAction'), connectedPolicy)).toBe(false);
        expect(isReportFieldImportedFromIntegration(undefined, connectedPolicy)).toBe(false);
        expect(isReportFieldImportedFromIntegration(null, connectedPolicy)).toBe(false);
    });
});

describe('WorkspaceReportFieldUtils.getPreservedListFieldOptions', () => {
    function listField(overrides: Partial<PolicyReportField> = {}): PolicyReportField {
        return {
            name: 'List field',
            fieldID: 'list',
            type: CONST.REPORT_FIELD_TYPES.LIST,
            defaultValue: 'A',
            values: ['A', 'B'],
            disabledOptions: [false, false],
            orderWeight: 1,
            deletable: false,
            keys: ['key-a', 'key-b'],
            externalIDs: ['id-a', 'id-b'],
            isTax: false,
            ...overrides,
        };
    }

    it('refreshes a report to the policy options when nothing would be re-enabled', () => {
        // Given a draft report snapshot that still enables an option the policy has since disabled
        const policyField = listField({disabledOptions: [false, true]});
        const reportField = listField({disabledOptions: [false, false]});

        // When the policy field is deleted
        const result = getPreservedListFieldOptions(policyField, reportField, false);

        // Then the report adopts the policy options so its stale snapshot does not re-enable the disabled one
        expect(result).toEqual({
            values: ['A', 'B'],
            keys: ['key-a', 'key-b'],
            disabledOptions: [false, true],
            externalIDs: ['id-a', 'id-b'],
        });
    });

    it('skips a report when the policy would re-enable an option it disabled', () => {
        // Given a report that disabled B while the policy enables it (a swap also disabling A)
        const policyField = listField({disabledOptions: [true, false]});
        const reportField = listField({disabledOptions: [false, true]});

        // When the policy field is deleted
        const result = getPreservedListFieldOptions(policyField, reportField, true);

        // Then the report is left untouched so B is not re-enabled, matching Auth
        expect(result).toBeUndefined();
    });

    it('keeps an approved report hidden when the policy still offers an option', () => {
        // Given an approved report with every option disabled (field hidden)
        const policyField = listField({disabledOptions: [false, false]});
        const reportField = listField({disabledOptions: [true, true]});

        // When the policy field is deleted for an approved report (hidden guard on)
        const result = getPreservedListFieldOptions(policyField, reportField, true);

        // Then it stays hidden because the hidden guard applies to approved reports
        expect(result).toBeUndefined();
    });

    it('lets a draft report adopt a newly enabled option even when its cached options were all disabled', () => {
        // Given a draft (non-approved) report that hid the field while the policy adds a new enabled option C
        const policyField = listField({values: ['A', 'B', 'C'], disabledOptions: [true, true, false], keys: ['key-a', 'key-b', 'key-c'], externalIDs: ['id-a', 'id-b', 'id-c']});
        const reportField = listField({disabledOptions: [true, true]});

        // When the policy field is deleted for a draft report (hidden guard off)
        const result = getPreservedListFieldOptions(policyField, reportField, false);

        // Then it refreshes to the policy options instead of staying hidden, matching Auth for drafts
        expect(result).toEqual({
            values: ['A', 'B', 'C'],
            keys: ['key-a', 'key-b', 'key-c'],
            disabledOptions: [true, true, false],
            externalIDs: ['id-a', 'id-b', 'id-c'],
        });
    });

    it('prepends a removed selected option as disabled, resolving its identity by external ID across duplicate labels', () => {
        // Given a report whose selected value C is gone from the policy and shares its label with an older option
        const policyField = listField();
        const reportField = listField({
            values: ['A', 'C', 'C'],
            keys: ['key-a', 'key-c-old', 'key-c-current'],
            externalIDs: ['id-a', 'id-c-old', 'id-c-current'],
            disabledOptions: [false, false, false],
            value: 'C',
            externalID: 'id-c-current',
        });

        // When the policy field is deleted
        const result = getPreservedListFieldOptions(policyField, reportField, false);

        // Then C is prepended disabled with the selected option's own key and external ID, not the first label match's
        expect(result).toEqual({
            values: ['C', 'A', 'B'],
            keys: ['key-c-current', 'key-a', 'key-b'],
            disabledOptions: [true, false, false],
            externalIDs: ['id-c-current', 'id-a', 'id-b'],
        });
    });

    it('prepends an empty external ID for a removed selection that has none, keeping the other options IDs', () => {
        // Given a removed selected value C that never had an external ID while the policy options still do
        const policyField = listField();
        const reportField = listField({
            values: ['A', 'B', 'C'],
            keys: ['key-a', 'key-b', 'key-c'],
            externalIDs: ['id-a', 'id-b', ''],
            disabledOptions: [false, false, false],
            value: 'C',
            externalID: '',
        });

        // When the policy field is deleted
        const result = getPreservedListFieldOptions(policyField, reportField, false);

        // Then C gets an empty placeholder so the remaining options keep their external IDs
        expect(result).toEqual({
            values: ['C', 'A', 'B'],
            keys: ['key-c', 'key-a', 'key-b'],
            disabledOptions: [true, false, false],
            externalIDs: ['', 'id-a', 'id-b'],
        });
    });

    it('prepends the saved selected external ID when the cached option array is missing it', () => {
        // Given a removed selection whose saved external ID is valid but absent from the cached options array
        const policyField = listField();
        const reportField = listField({
            values: ['A', 'B', 'C'],
            keys: ['key-a', 'key-b', 'key-c'],
            externalIDs: ['id-a', 'id-b', ''],
            disabledOptions: [false, false, false],
            value: 'C',
            externalID: 'id-c-saved',
        });

        // When the policy field is deleted
        const result = getPreservedListFieldOptions(policyField, reportField, false);

        // Then the prepended entry keeps the saved identity instead of writing an empty placeholder
        expect(result).toEqual({
            values: ['C', 'A', 'B'],
            keys: ['key-c', 'key-a', 'key-b'],
            disabledOptions: [true, false, false],
            externalIDs: ['id-c-saved', 'id-a', 'id-b'],
        });
    });

    it('skips a report whose options already match the policy', () => {
        // Given a report snapshot identical to the policy field
        const field = listField();

        // When the policy field is deleted
        const result = getPreservedListFieldOptions(field, listField(), true);

        // Then nothing is written because the options already match
        expect(result).toBeUndefined();
    });
});
