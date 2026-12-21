import {
    getExistingReportFieldByName,
    getUnsupportedReportFieldFormulaParts,
    hasFormulaPartsInInitialValue,
    hasUnsavedReportFieldDraft,
    isReportFieldDraftRoute,
    isReportFieldImportedFromIntegration,
} from '@libs/WorkspaceReportFieldUtils';

import CONST from '@src/CONST';
import SCREENS from '@src/SCREENS';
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

describe('WorkspaceReportFieldUtils.hasUnsavedReportFieldDraft', () => {
    it('returns false for a missing or freshly reset draft', () => {
        // Given no draft yet, the empty draft that setInitialCreateReportFieldsForm writes when Add field opens,
        // and that same draft after a list value was added and then removed again
        // When checking whether leaving the create flow would lose anything
        // Then there is nothing to lose, so closing the RHP must not ask to discard changes
        expect(hasUnsavedReportFieldDraft(undefined)).toBe(false);
        expect(hasUnsavedReportFieldDraft({name: '', type: '', initialValue: ''})).toBe(false);
        expect(hasUnsavedReportFieldDraft({name: '', type: '', initialValue: '', listValues: [], disabledListValues: []})).toBe(false);
    });

    it('returns true once the user has entered anything for the new field', () => {
        // Given a draft where the user filled in only one input: name, type, initial value or a list value
        // When checking whether leaving the create flow would lose anything
        // Then any single entered input counts, so closing the RHP asks before throwing it away
        expect(hasUnsavedReportFieldDraft({name: 'Project'})).toBe(true);
        expect(hasUnsavedReportFieldDraft({type: CONST.REPORT_FIELD_TYPES.LIST})).toBe(true);
        expect(hasUnsavedReportFieldDraft({initialValue: 'Default'})).toBe(true);
        expect(hasUnsavedReportFieldDraft({listValues: ['Sales'], disabledListValues: [false]})).toBe(true);
    });
});

describe('WorkspaceReportFieldUtils.isReportFieldDraftRoute', () => {
    const policyID = 'policy1';

    it('returns true for the screens that hold the draft of a new field', () => {
        // Given Add field and List values of the same workspace, for report and invoice fields
        // When checking whether going to them keeps the draft
        // Then it does, so browser back from List values to Add field must not ask to discard changes
        expect(isReportFieldDraftRoute({name: SCREENS.WORKSPACE.REPORT_FIELDS_CREATE, params: {policyID}}, policyID, false)).toBe(true);
        expect(isReportFieldDraftRoute({name: SCREENS.WORKSPACE.REPORT_FIELDS_LIST_VALUES, params: {policyID}}, policyID, false)).toBe(true);
        expect(isReportFieldDraftRoute({name: SCREENS.WORKSPACE.INVOICE_FIELDS_CREATE, params: {policyID}}, policyID, true)).toBe(true);
        expect(isReportFieldDraftRoute({name: SCREENS.WORKSPACE.INVOICE_FIELDS_LIST_VALUES, params: {policyID}}, policyID, true)).toBe(true);
    });

    it('returns false for screens that belong to something else', () => {
        // Given Add field of another workspace, List values of an existing field, Add field of the other field type, and an unrelated screen
        // When checking whether going to them keeps the draft
        // Then it doesn't, so leaving for them still asks to discard changes
        expect(isReportFieldDraftRoute({name: SCREENS.WORKSPACE.REPORT_FIELDS_CREATE, params: {policyID: 'policy2'}}, policyID, false)).toBe(false);
        expect(isReportFieldDraftRoute({name: SCREENS.WORKSPACE.REPORT_FIELDS_LIST_VALUES, params: {policyID, reportFieldID: 'field1'}}, policyID, false)).toBe(false);
        expect(isReportFieldDraftRoute({name: SCREENS.WORKSPACE.INVOICE_FIELDS_CREATE, params: {policyID}}, policyID, false)).toBe(false);
        expect(isReportFieldDraftRoute({name: SCREENS.WORKSPACE.REPORTS, params: {policyID}}, policyID, false)).toBe(false);
    });
});
