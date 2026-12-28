import {WRITE_COMMANDS} from '@libs/API/types';
import DateUtils from '@libs/DateUtils';
import {getLatestError} from '@libs/ErrorUtils';
import {generateFieldID} from '@libs/WorkspaceReportFieldUtils';

import CONST from '@src/CONST';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import * as Policy from '@src/libs/actions/Policy/Policy';
import * as ReportField from '@src/libs/actions/Policy/ReportField';
import type {CreateReportFieldParams} from '@src/libs/actions/Policy/ReportField';
import HttpUtils from '@src/libs/HttpUtils';
import * as NetworkStore from '@src/libs/Network/NetworkStore';
import * as SequentialQueue from '@src/libs/Network/SequentialQueue';
import * as ReportUtils from '@src/libs/ReportUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/WorkspaceReportFieldForm';
import type {PolicyReportField, Policy as PolicyType, Report} from '@src/types/onyx';
import type {OnyxValueWithOfflineFeedback} from '@src/types/onyx/OnyxCommon';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type {MockFetch} from '../utils/TestHelper';

import createRandomPolicy from '../utils/collections/policies';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

type PolicyReportFieldWithOfflineFeedback = Record<string, OnyxValueWithOfflineFeedback<PolicyReportField>>;
type PolicyReportFieldWithoutOfflineFeedback = Record<string, PolicyReportField>;

OnyxUpdateManager();
describe('actions/ReportField', () => {
    function connectToFetchPolicy(policyID: string): Promise<OnyxEntry<PolicyType>> {
        return new Promise((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                callback: (workspace) => {
                    connection.unsubscribe();
                    resolve(workspace);
                },
            });
        });
    }

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    let mockFetch: MockFetch;
    beforeEach(() => {
        mockFetch = TestHelper.getGlobalFetchMock();
        global.fetch = mockFetch;

        // Ensure clean queues and no pending requests between tests
        SequentialQueue.resetQueue();
        HttpUtils.cancelPendingRequests();
        NetworkStore.checkRequiredData();
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    describe.each([false, true])('legacy field error cleanup for invoice fields: %s', (isInvoiceField) => {
        afterEach(() => mockFetch.resume());

        it.each(['create', 'update'])('clears only this field legacy error after a successful %s retry', async (operation) => {
            // Given an old field-keyed failure alongside unrelated field, setting, delete, and title errors
            const name = 'Legacy Field';
            const target = isInvoiceField ? CONST.REPORT_FIELD_TARGETS.INVOICE : CONST.REPORT_FIELD_TARGETS.EXPENSE;
            const fieldID = generateFieldID(name, isInvoiceField ? target : undefined);
            const fieldKey = ReportUtils.getReportFieldKey(fieldID);
            const field: PolicyReportField = {
                name,
                fieldID,
                target,
                type: CONST.REPORT_FIELD_TYPES.TEXT,
                defaultValue: 'Old value',
                values: [],
                disabledOptions: [],
                orderWeight: 1,
                deletable: true,
                keys: [],
                externalIDs: [],
                isTax: false,
            };
            const otherFieldKey = 'expensify_other';
            const deleteErrorKey = '123';
            const unrelatedErrors = {
                [otherFieldKey]: {save: 'Another field failed'},
                name: {save: 'Workspace name failed'},
                fieldList: {[deleteErrorKey]: 'Delete failed', [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: 'Title setting failed'},
            };
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0),
                fieldList: operation === 'update' ? {[fieldKey]: field} : {},
                errorFields: {...unrelatedErrors, [fieldKey]: {save: 'Legacy field save failed'}},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            const saveField = (policy: OnyxEntry<PolicyType>) => {
                if (operation === 'update') {
                    ReportField.updateReportFieldInitialValue({policy, reportFieldID: fieldID, newInitialValue: 'New value'});
                    return;
                }
                ReportField.createReportField({
                    policy,
                    name,
                    type: CONST.REPORT_FIELD_TYPES.TEXT,
                    initialValue: 'New value',
                    listValues: [],
                    disabledListValues: [],
                    policyReportIDs: [],
                    isInvoiceField,
                });
            };

            // When the first save fails, success-only cleanup must not discard the old feedback
            mockFetch.pause();
            saveField(fakePolicy);
            await waitForBatchedUpdates();
            mockFetch.fail();
            mockFetch.resume();
            await waitForBatchedUpdates();
            const failedPolicy = await connectToFetchPolicy(fakePolicy.id);

            // Then the legacy key and field-local failure remain available
            expect(failedPolicy?.errorFields).toEqual(fakePolicy.errorFields);
            expect(failedPolicy?.fieldList?.[fieldKey]?.errors).toBeTruthy();

            // When the same field is successfully retried
            mockFetch.succeed();
            mockFetch.pause();
            saveField(failedPolicy);
            await waitForBatchedUpdates();
            mockFetch.resume();
            await waitForBatchedUpdates();
            const savedPolicy = await connectToFetchPolicy(fakePolicy.id);

            // Then only this field's obsolete error key disappears
            expect(savedPolicy?.errorFields).toEqual(unrelatedErrors);
            expect(savedPolicy?.fieldList?.[fieldKey]?.errors).toBeFalsy();
            expect(savedPolicy?.fieldList?.[fieldKey]?.defaultValue).toBe('New value');
        });
    });

    describe('createReportField', () => {
        it.each(['New Field', 'Failed Field'])('does not count failed adds when assigning the order of %s', async (name) => {
            // Given valid, failed, and offline fields, including a possible retry with the same name
            const field = {
                name: 'Valid Field',
                type: CONST.REPORT_FIELD_TYPES.TEXT,
                defaultValue: '',
                values: [],
                disabledOptions: [],
                fieldID: generateFieldID('Valid Field'),
                orderWeight: 1,
                deletable: true,
                keys: [],
                externalIDs: [],
                isTax: false,
            };
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0),
                fieldList: {
                    [ReportUtils.getReportFieldKey(field.fieldID)]: field,
                    [ReportUtils.getReportFieldKey(generateFieldID('Failed Field'))]: {
                        ...field,
                        name: 'Failed Field',
                        fieldID: generateFieldID('Failed Field'),
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                        errors: {[DateUtils.getMicroseconds()]: 'Creation failed'},
                    },
                    [ReportUtils.getReportFieldKey(generateFieldID('Offline Field'))]: {
                        ...field,
                        name: 'Offline Field',
                        fieldID: generateFieldID('Offline Field'),
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    },
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When creating or retrying a field while the request is pending
            mockFetch.pause();
            ReportField.createReportField({policy: fakePolicy, name, type: CONST.REPORT_FIELD_TYPES.TEXT, initialValue: '', listValues: [], disabledListValues: [], policyReportIDs: []});
            await waitForBatchedUpdates();

            // Then only the valid and offline fields contribute to the new position
            const policy = await connectToFetchPolicy(fakePolicy.id);
            expect(policy?.fieldList?.[ReportUtils.getReportFieldKey(generateFieldID(name))]?.orderWeight).toBe(3);
            mockFetch.resume();
            await waitForBatchedUpdates();
            const body = TestHelper.getFetchMockCalls(WRITE_COMMANDS.CREATE_WORKSPACE_REPORT_FIELD).at(0)?.[1]?.body;
            const reportFields = body instanceof FormData ? body.get('reportFields') : null;
            expect(reportFields).toContain('"orderWeight":3');
        });

        afterEach(() => {
            // Make sure paused fetches don’t leak between tests
            mockFetch?.resume?.();
        });
        it('creates a new text report field of a workspace', async () => {
            mockFetch.pause();
            Onyx.set(ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM_DRAFT, {});
            await waitForBatchedUpdates();

            const fakePolicy = createRandomPolicy(0);
            const reportFieldName = 'Test Field';
            const reportFieldID = generateFieldID(reportFieldName);
            const reportFieldKey = ReportUtils.getReportFieldKey(reportFieldID);
            const newReportField: OnyxValueWithOfflineFeedback<PolicyReportField> = {
                name: reportFieldName,
                type: CONST.REPORT_FIELD_TYPES.TEXT,
                target: 'expense',
                defaultValue: 'Default Value',
                values: [],
                disabledOptions: [],
                fieldID: reportFieldID,
                orderWeight: 1,
                deletable: false,
                keys: [],
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                externalIDs: [],
                isTax: false,
            };
            const createReportFieldArguments: CreateReportFieldParams = {
                policy: fakePolicy,
                name: reportFieldName,
                type: CONST.REPORT_FIELD_TYPES.TEXT,
                initialValue: 'Default Value',
                listValues: [],
                disabledListValues: [],
                policyReportIDs: [],
            };

            ReportField.createReportField(createReportFieldArguments);
            await waitForBatchedUpdates();

            let policy: OnyxEntry<PolicyType> = await connectToFetchPolicy(fakePolicy.id);

            // check if the new report field was added to the policy
            expect(policy?.fieldList).toStrictEqual<PolicyReportFieldWithOfflineFeedback>({
                [reportFieldKey]: {...newReportField, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
            });

            // Check for success data
            mockFetch.resume();
            await waitForBatchedUpdates();

            policy = await connectToFetchPolicy(fakePolicy.id);

            // Check if the policy pending action was cleared
            expect(policy?.fieldList?.[reportFieldKey]?.pendingAction).toBeFalsy();
        });

        it('creates a new date report field of a workspace', async () => {
            mockFetch.pause();
            Onyx.set(ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM_DRAFT, {});
            await waitForBatchedUpdates();

            const fakePolicy = createRandomPolicy(0);
            const reportFieldName = 'Test Field 2';
            const reportFieldID = generateFieldID(reportFieldName);
            const reportFieldKey = ReportUtils.getReportFieldKey(reportFieldID);
            const defaultDate = DateUtils.extractDate(new Date().toString());
            const newReportField: OnyxValueWithOfflineFeedback<PolicyReportField> = {
                name: reportFieldName,
                type: CONST.REPORT_FIELD_TYPES.DATE,
                target: 'expense',
                defaultValue: defaultDate,
                values: [],
                disabledOptions: [],
                fieldID: reportFieldID,
                orderWeight: 1,
                deletable: false,
                keys: [],
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                externalIDs: [],
                isTax: false,
            };
            const createReportFieldArguments: CreateReportFieldParams = {
                policy: fakePolicy,
                name: reportFieldName,
                type: CONST.REPORT_FIELD_TYPES.DATE,
                initialValue: defaultDate,
                listValues: [],
                disabledListValues: [],
                policyReportIDs: [],
            };

            ReportField.createReportField(createReportFieldArguments);
            await waitForBatchedUpdates();

            let policy: OnyxEntry<PolicyType> = await connectToFetchPolicy(fakePolicy.id);

            // check if the new report field was added to the policy
            expect(policy?.fieldList).toStrictEqual<PolicyReportFieldWithOfflineFeedback>({
                [reportFieldKey]: {...newReportField, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
            });

            // Check for success data
            mockFetch.resume();
            await waitForBatchedUpdates();

            policy = await connectToFetchPolicy(fakePolicy.id);

            // Check if the policy pending action was cleared
            expect(policy?.fieldList?.[reportFieldKey]?.pendingAction).toBeFalsy();
        });

        it('creates a new list report field of a workspace', async () => {
            mockFetch.pause();
            Onyx.set(ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM_DRAFT, {
                [INPUT_IDS.LIST_VALUES]: ['Value 1', 'Value 2'],
                [INPUT_IDS.DISABLED_LIST_VALUES]: [false, true],
            });
            await waitForBatchedUpdates();

            const fakePolicy = createRandomPolicy(0);
            const reportFieldName = 'Test Field 3';
            const reportFieldID = generateFieldID(reportFieldName);
            const reportFieldKey = ReportUtils.getReportFieldKey(reportFieldID);
            const newReportField: OnyxValueWithOfflineFeedback<PolicyReportField> = {
                name: reportFieldName,
                type: CONST.REPORT_FIELD_TYPES.LIST,
                target: 'expense',
                defaultValue: '',
                values: ['Value 1', 'Value 2'],
                disabledOptions: [false, true],
                fieldID: reportFieldID,
                orderWeight: 1,
                deletable: false,
                keys: [],
                externalIDs: [],
                isTax: false,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            };
            const createReportFieldArguments: CreateReportFieldParams = {
                policy: fakePolicy,
                name: reportFieldName,
                type: CONST.REPORT_FIELD_TYPES.LIST,
                initialValue: '',
                listValues: ['Value 1', 'Value 2'],
                disabledListValues: [false, true],
                policyReportIDs: [],
            };

            ReportField.createReportField(createReportFieldArguments);
            await waitForBatchedUpdates();

            let policy: OnyxEntry<PolicyType> = await connectToFetchPolicy(fakePolicy.id);

            // check if the new report field was added to the policy
            expect(policy?.fieldList).toStrictEqual<PolicyReportFieldWithOfflineFeedback>({
                [reportFieldKey]: {...newReportField, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
            });

            // Check for success data
            mockFetch.resume();
            await waitForBatchedUpdates();

            policy = await connectToFetchPolicy(fakePolicy.id);

            // Check if the policy pending action was cleared
            expect(policy?.fieldList?.[reportFieldKey].pendingAction).toBeFalsy();
        });

        it('keeps the failed report field with an error until the error is dismissed', async () => {
            // Given a workspace with a report title error
            const reportFieldName = 'Test Field';
            const reportFieldID = generateFieldID(reportFieldName);
            const reportFieldKey = ReportUtils.getReportFieldKey(reportFieldID);
            const titleErrors = {[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: 'Title error'};
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0),
                fieldList: {},
                errorFields: {fieldList: titleErrors},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When creating a report field fails on the server
            mockFetch.pause();
            ReportField.createReportField({
                policy: fakePolicy,
                name: reportFieldName,
                type: CONST.REPORT_FIELD_TYPES.TEXT,
                initialValue: '{field:DoesNotExist}',
                listValues: [],
                disabledListValues: [],
                policyReportIDs: [],
            });
            await waitForBatchedUpdates();
            mockFetch.fail();
            mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the field stays in the list with its error so the user can see which field failed, and the title error is kept
            let policy = await connectToFetchPolicy(fakePolicy.id);
            expect(policy?.fieldList?.[reportFieldKey]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            expect(policy?.fieldList?.[reportFieldKey]?.errors).toBeTruthy();
            expect(policy?.errorFields?.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]).toBe(titleErrors[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]);

            // When an unrelated policy action clears the shared errors
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, {errorFields: null});
            policy = await connectToFetchPolicy(fakePolicy.id);

            // Then the field remains failed and excluded from report fields even without policy errors
            expect(policy?.fieldList?.[reportFieldKey]?.errors).toBeTruthy();
            expect(ReportUtils.isFailedReportFieldAdd(policy?.fieldList?.[reportFieldKey])).toBe(true);
            expect(ReportUtils.getReportFieldsWithoutFailedAdds(policy?.fieldList)).toEqual({});

            // When the user dismisses the error
            ReportField.clearReportFieldErrors(policy, reportFieldID);
            await waitForBatchedUpdates();

            // Then the failed field and its errors are removed without recreating shared errors
            policy = await connectToFetchPolicy(fakePolicy.id);
            expect(policy?.fieldList?.[reportFieldKey]).toBeUndefined();
            expect(policy?.errorFields).toBeFalsy();
        });
    });

    it.each([false, true])('keeps the latest field-local server error and clears it on retry (invoice: %p)', async (isInvoiceField) => {
        // Given a failed field creation with a detailed server error in the new response location
        const fakePolicy = createRandomPolicy(0);
        const name = 'Invalid Formula Field';
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
        const reportFieldID = generateFieldID(name, isInvoiceField ? CONST.REPORT_FIELD_TARGETS.INVOICE : undefined);
        const fieldKey = ReportUtils.getReportFieldKey(reportFieldID);
        const command = isInvoiceField ? WRITE_COMMANDS.CREATE_WORKSPACE_INVOICE_FIELD : WRITE_COMMANDS.CREATE_WORKSPACE_REPORT_FIELD;
        const serverErrorTime = DateUtils.getMicroseconds() + 1000000;
        const serverMessage = 'Formula field {field:DoesNotExist} not recognized';
        mockFetch.mockAPICommand(command, () => ({
            jsonCode: 400,
            onyxData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    value: {fieldList: {[fieldKey]: {errors: {[serverErrorTime]: serverMessage}}}},
                },
            ],
        }));
        const args: CreateReportFieldParams = {
            policy: fakePolicy,
            name,
            type: CONST.REPORT_FIELD_TYPES.TEXT,
            initialValue: '{field:DoesNotExist}',
            listValues: [],
            disabledListValues: [],
            policyReportIDs: [],
            isInvoiceField,
        };

        // When the server rejects the formula
        ReportField.createReportField(args);
        await waitForBatchedUpdates();
        let policy = await connectToFetchPolicy(fakePolicy.id);

        // Then the detailed server error wins over the generic failure fallback
        expect(getLatestError(policy?.fieldList?.[fieldKey]?.errors ?? undefined)).toEqual({[serverErrorTime]: serverMessage});
        expect(ReportUtils.isFailedReportFieldAdd(policy?.fieldList?.[fieldKey])).toBe(true);

        // When the user retries with a valid value and the same name
        mockFetch.mockAPICommand(command, () => ({jsonCode: 200}));
        mockFetch.pause();
        ReportField.createReportField({...args, policy, initialValue: 'Valid value'});
        await waitForBatchedUpdates();
        policy = await connectToFetchPolicy(fakePolicy.id);

        // Then stale errors are cleared immediately and remain cleared after success
        expect(policy?.fieldList?.[fieldKey]?.defaultValue).toBe('Valid value');
        expect(policy?.fieldList?.[fieldKey]?.errors).toBeFalsy();
        expect(ReportUtils.isFailedReportFieldAdd(policy?.fieldList?.[fieldKey])).toBe(false);
        mockFetch.resume();
        await waitForBatchedUpdates();
        policy = await connectToFetchPolicy(fakePolicy.id);
        expect(policy?.fieldList?.[fieldKey]?.errors).toBeFalsy();
        expect(policy?.fieldList?.[fieldKey]?.pendingAction).toBeFalsy();
    });

    describe('clearReportFieldErrors', () => {
        it.each([undefined, CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD])('keeps an error-free field with pending action %s when clearing errors', async (pendingAction) => {
            // Given an existing field or an offline add that has not failed
            const reportField: OnyxValueWithOfflineFeedback<PolicyReportField> = {
                name: 'Offline Field',
                type: CONST.REPORT_FIELD_TYPES.TEXT,
                defaultValue: '',
                values: [],
                disabledOptions: [],
                fieldID: generateFieldID('Offline Field'),
                orderWeight: 1,
                deletable: true,
                keys: [],
                externalIDs: [],
                isTax: false,
                ...(pendingAction ? {pendingAction} : {}),
            };
            const fieldKey = ReportUtils.getReportFieldKey(reportField.fieldID);
            const fakePolicy = {...createRandomPolicy(0), fieldList: {[fieldKey]: reportField}};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When a caller clears errors before creation has completed
            ReportField.clearReportFieldErrors(fakePolicy, reportField.fieldID);
            await waitForBatchedUpdates();

            // Then the field and its pending action remain intact
            const policy = await connectToFetchPolicy(fakePolicy.id);
            expect(policy?.fieldList?.[fieldKey]).toEqual(reportField);
        });

        it('clears the errors of an existing report field without removing it', async () => {
            // Given an existing report field whose initial value update was rejected by the server
            const reportFieldName = 'Test Field';
            const reportFieldID = generateFieldID(reportFieldName);
            const reportFieldKey = ReportUtils.getReportFieldKey(reportFieldID);
            const reportField: PolicyReportField = {
                name: reportFieldName,
                type: CONST.REPORT_FIELD_TYPES.TEXT,
                defaultValue: 'Default Value',
                values: [],
                disabledOptions: [],
                fieldID: reportFieldID,
                orderWeight: 1,
                deletable: false,
                keys: [],
                externalIDs: [],
                isTax: false,
            };
            const errorKey = DateUtils.getMicroseconds();
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0),
                fieldList: {[reportFieldKey]: {...reportField, errors: {[errorKey]: 'Formula field {field:DoesNotExist} not recognized'}}},
                errorFields: {fieldList: {[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: 'Title error'}},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When the user dismisses the error
            ReportField.clearReportFieldErrors(fakePolicy, reportFieldID);
            await waitForBatchedUpdates();

            // Then the error is cleared and the field is kept, because it already exists on the server
            const policy = await connectToFetchPolicy(fakePolicy.id);
            expect(policy?.fieldList?.[reportFieldKey]).toEqual(reportField);
            expect(policy?.fieldList?.[reportFieldKey]?.errors).toBeFalsy();
            expect(policy?.errorFields).toEqual(fakePolicy.errorFields);
        });
    });

    it('optimistically treats Text type with formula-like initial value as Formula', async () => {
        mockFetch.pause();
        Onyx.set(ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM_DRAFT, {});
        await waitForBatchedUpdates();

        const fakePolicy = createRandomPolicy(0);
        const reportFieldName = 'Formula-ish Text Field';
        const reportFieldID = generateFieldID(reportFieldName);
        const reportFieldKey = ReportUtils.getReportFieldKey(reportFieldID);
        const formulaInitialValue = '{report:id}';
        const expectedReportField: OnyxValueWithOfflineFeedback<PolicyReportField> = {
            name: reportFieldName,
            type: CONST.REPORT_FIELD_TYPES.FORMULA,
            target: 'expense',
            defaultValue: formulaInitialValue,
            values: [],
            disabledOptions: [],
            fieldID: reportFieldID,
            orderWeight: 1,
            deletable: false,
            keys: [],
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            externalIDs: [],
            isTax: false,
        };
        const createReportFieldArguments: CreateReportFieldParams = {
            policy: fakePolicy,
            name: reportFieldName,
            type: CONST.REPORT_FIELD_TYPES.TEXT,
            initialValue: formulaInitialValue,
            listValues: [],
            disabledListValues: [],
            policyReportIDs: [],
        };

        ReportField.createReportField(createReportFieldArguments);
        await waitForBatchedUpdates();

        const policy = await connectToFetchPolicy(fakePolicy.id);

        expect(policy?.fieldList).toStrictEqual<PolicyReportFieldWithOfflineFeedback>({
            [reportFieldKey]: {...expectedReportField, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
        });
    });

    describe('deleteReportField', () => {
        afterEach(() => mockFetch.resume());

        it.each([
            {value: '', disabledOptions: [true, true]},
            {value: 'B', disabledOptions: [true, true]},
            {value: '', disabledOptions: [false, true]},
            {value: 'B', disabledOptions: [false, true]},
        ])('preserves list option visibility after deletion with %j', async ({value, disabledOptions}) => {
            // Given an open report with an older list snapshot and a policy with different options
            mockFetch.pause();
            const policy = createRandomPolicy(0);
            const field: PolicyReportField = {
                name: 'List field',
                fieldID: 'list',
                type: CONST.REPORT_FIELD_TYPES.LIST,
                defaultValue: 'A',
                values: ['A', 'B'],
                disabledOptions,
                orderWeight: 1,
                deletable: false,
                keys: ['key-a', 'key-b'],
                externalIDs: ['id-a', 'id-b'],
                isTax: false,
            };
            const fieldKey = ReportUtils.getReportFieldKey(field.fieldID);
            policy.fieldList = {[fieldKey]: field};
            const snapshot = {...field, values: ['B', 'old'], keys: ['key-b', 'key-old'], disabledOptions: [], externalIDs: ['id-b', 'id-old'], value};
            const report: Report = {
                reportID: '1',
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
                fieldList: {[fieldKey]: snapshot},
            };
            const legacyReport = {...report, reportID: '2', fieldList: {[field.fieldID]: snapshot}};
            // Unsettled reports get the workspace options overlaid, so submitted and approved-but-unpaid must both be preserved
            const submittedReport: Report = {...report, reportID: '8', stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED};
            const approvedReport: Report = {...report, reportID: '9', stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED};
            const excludedReports: Report[] = [
                {...report, reportID: '3', policyID: 'other'},
                {...report, reportID: '4', type: CONST.REPORT.TYPE.CHAT},
                // Reimbursed reports are settled, so the workspace options are no longer overlaid and the snapshot stays frozen
                {...report, reportID: '5', stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED},
                {...report, reportID: '6', fieldList: {}},
                {...report, reportID: '7', type: CONST.REPORT.TYPE.INVOICE},
            ];
            const reports = Object.fromEntries(
                [report, legacyReport, submittedReport, approvedReport, ...excludedReports].map((entry) => [`${ONYXKEYS.COLLECTION.REPORT}${entry.reportID}`, entry]),
            );
            // A report whose ID was cleared (e.g. last expense deleted offline) must not produce a report_undefined key
            // @ts-expect-error reportID is intentionally missing to cover the cleared-ID guard
            const reportWithoutID: Report = {...report, reportID: undefined};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT, reports);

            // When deleting the policy field before the server has responded
            ReportField.deleteReportFields({policy, reports: {...reports, missing: reportWithoutID}, reportFieldsToUpdate: [fieldKey]});
            await waitForBatchedUpdates();

            // Then option arrays stay aligned without losing the selected value or touching unrelated reports
            const optimisticReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`);
            expect(optimisticReport?.fieldList?.[fieldKey]).toEqual({...snapshot, values: field.values, keys: field.keys, disabledOptions, externalIDs: field.externalIDs});
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}undefined`)).toBeUndefined();
            for (const excluded of excludedReports) {
                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${excluded.reportID}`)).toEqual(excluded);
            }

            mockFetch.resume();
            await waitForBatchedUpdates();
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.fieldList?.[fieldKey]).toBeFalsy();
            for (const [reportID, key] of [
                ['1', fieldKey],
                ['2', field.fieldID],
                ['8', fieldKey],
                ['9', fieldKey],
            ]) {
                const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
                const reportField = updatedReport?.fieldList?.[key];
                expect(reportField).toEqual({...snapshot, values: field.values, keys: field.keys, disabledOptions, externalIDs: field.externalIDs});
                if (!reportField) {
                    throw new Error('Expected the report field snapshot to remain after deletion');
                }
                expect(ReportUtils.shouldHideSingleReportField(reportField)).toBe(disabledOptions.every(Boolean));
                expect(ReportUtils.getReportFieldOptionExternalID(reportField, 'A')).toBe('id-a');
                expect(ReportUtils.getReportFieldOptionExternalID(reportField, 'B')).toBe('id-b');
            }
        });

        it('keeps an option disabled when the report had it disabled but the policy re-enabled it', async () => {
            // Given a report whose snapshot disabled option B while the policy has since re-enabled it
            mockFetch.pause();
            const policy = createRandomPolicy(0);
            const field: PolicyReportField = {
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
            };
            const fieldKey = ReportUtils.getReportFieldKey(field.fieldID);
            policy.fieldList = {[fieldKey]: field};
            const snapshot = {...field, disabledOptions: [false, true]};
            const report: Report = {reportID: '1', policyID: policy.id, type: CONST.REPORT.TYPE.EXPENSE, fieldList: {[fieldKey]: snapshot}};
            const reports = {[`${ONYXKEYS.COLLECTION.REPORT}1`]: report};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT, reports);

            // When deleting the policy field before the server has responded
            ReportField.deleteReportFields({policy, reports, reportFieldsToUpdate: [fieldKey]});
            await waitForBatchedUpdates();

            // Then B stays disabled instead of being re-enabled from the policy, matching Auth on reload
            const optimisticReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}1`);
            expect(optimisticReport?.fieldList?.[fieldKey]?.disabledOptions).toEqual([false, true]);

            mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('keeps the report options when the policy swaps which option is enabled after approval', async () => {
            // Given a report that offers A (B disabled) while the policy has since swapped to offer B (A disabled)
            mockFetch.pause();
            const policy = createRandomPolicy(0);
            const field: PolicyReportField = {
                name: 'List field',
                fieldID: 'list',
                type: CONST.REPORT_FIELD_TYPES.LIST,
                defaultValue: 'A',
                values: ['A', 'B'],
                disabledOptions: [true, false],
                orderWeight: 1,
                deletable: false,
                keys: ['key-a', 'key-b'],
                externalIDs: ['id-a', 'id-b'],
                isTax: false,
            };
            const fieldKey = ReportUtils.getReportFieldKey(field.fieldID);
            policy.fieldList = {[fieldKey]: field};
            const snapshot = {...field, disabledOptions: [false, true]};
            const report: Report = {
                reportID: '1',
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                fieldList: {[fieldKey]: snapshot},
            };
            const reports = {[`${ONYXKEYS.COLLECTION.REPORT}1`]: report};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT, reports);

            // When deleting the policy field before the server has responded
            ReportField.deleteReportFields({policy, reports, reportFieldsToUpdate: [fieldKey]});
            await waitForBatchedUpdates();

            // Then the report keeps its own options so the field stays visible, instead of both being disabled, matching Auth on reload
            const optimisticReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}1`);
            const reportField = optimisticReport?.fieldList?.[fieldKey];
            expect(reportField?.disabledOptions).toEqual([false, true]);
            if (!reportField) {
                throw new Error('Expected the report field snapshot to remain after deletion');
            }
            expect(ReportUtils.shouldHideSingleReportField(reportField)).toBe(false);

            mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('keeps a selected option the workspace removed as a disabled entry with its key and external ID', async () => {
            // Given a report whose selected value C is no longer in the workspace list
            mockFetch.pause();
            const policy = createRandomPolicy(0);
            const field: PolicyReportField = {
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
            };
            const fieldKey = ReportUtils.getReportFieldKey(field.fieldID);
            policy.fieldList = {[fieldKey]: field};
            const snapshot: PolicyReportField = {
                ...field,
                values: ['A', 'B', 'C'],
                keys: ['key-a', 'key-b', 'key-c'],
                externalIDs: ['id-a', 'id-b', 'id-c'],
                disabledOptions: [false, false, false],
                value: 'C',
                externalID: 'id-c',
            };
            const report: Report = {reportID: '1', policyID: policy.id, type: CONST.REPORT.TYPE.EXPENSE, fieldList: {[fieldKey]: snapshot}};
            const reports = {[`${ONYXKEYS.COLLECTION.REPORT}1`]: report};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT, reports);

            // When deleting the policy field before the server has responded
            ReportField.deleteReportFields({policy, reports, reportFieldsToUpdate: [fieldKey]});
            await waitForBatchedUpdates();

            // Then C is prepended as a disabled option keeping its key and external ID, matching Auth
            const optimisticReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}1`);
            const reportField = optimisticReport?.fieldList?.[fieldKey];
            expect(reportField?.values).toEqual(['C', 'A', 'B']);
            expect(reportField?.keys).toEqual(['key-c', 'key-a', 'key-b']);
            expect(reportField?.externalIDs).toEqual(['id-c', 'id-a', 'id-b']);
            expect(reportField?.disabledOptions).toEqual([true, false, false]);

            mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('resolves a removed selected option by its external ID when labels repeat', async () => {
            // Given a report with two options sharing the label C but different external IDs, with the newer one selected
            mockFetch.pause();
            const policy = createRandomPolicy(0);
            const field: PolicyReportField = {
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
            };
            const fieldKey = ReportUtils.getReportFieldKey(field.fieldID);
            policy.fieldList = {[fieldKey]: field};
            const snapshot: PolicyReportField = {
                ...field,
                values: ['A', 'C', 'C'],
                keys: ['key-a', 'key-c-old', 'key-c-current'],
                externalIDs: ['id-a', 'id-c-old', 'id-c-current'],
                disabledOptions: [false, false, false],
                value: 'C',
                externalID: 'id-c-current',
            };
            const report: Report = {reportID: '1', policyID: policy.id, type: CONST.REPORT.TYPE.EXPENSE, fieldList: {[fieldKey]: snapshot}};
            const reports = {[`${ONYXKEYS.COLLECTION.REPORT}1`]: report};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT, reports);

            // When deleting the policy field before the server has responded
            ReportField.deleteReportFields({policy, reports, reportFieldsToUpdate: [fieldKey]});
            await waitForBatchedUpdates();

            // Then the prepended entry keeps the selected option's own key and external ID, not the first matching label's
            const reportField = (await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}1`))?.fieldList?.[fieldKey];
            expect(reportField?.values).toEqual(['C', 'A', 'B']);
            expect(reportField?.keys).toEqual(['key-c-current', 'key-a', 'key-b']);
            expect(reportField?.externalIDs).toEqual(['id-c-current', 'id-a', 'id-b']);
            expect(reportField?.disabledOptions).toEqual([true, false, false]);

            mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it.each([[], undefined])('restores list snapshots when deletion fails with previous disabled options %j', async (disabledOptions) => {
            // Given a report whose original option arrays differ from its workspace
            mockFetch.pause();
            const policy = createRandomPolicy(0);
            const field: PolicyReportField = {
                name: 'List field',
                fieldID: 'list',
                type: CONST.REPORT_FIELD_TYPES.LIST,
                defaultValue: '',
                values: ['A', 'B'],
                disabledOptions: [true, true],
                orderWeight: 1,
                deletable: false,
                keys: [],
                externalIDs: [],
                isTax: false,
            };
            const fieldKey = ReportUtils.getReportFieldKey(field.fieldID);
            policy.fieldList = {[fieldKey]: field};
            const snapshot = {...field, values: ['old'], disabledOptions: disabledOptions ?? [], externalIDs: ['id-old'], value: 'old'};
            if (!disabledOptions) {
                Reflect.deleteProperty(snapshot, 'disabledOptions');
            }
            const report: Report = {
                reportID: '1',
                policyID: policy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
                fieldList: {[fieldKey]: snapshot},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);

            // When the deletion is applied optimistically and then rejected
            mockFetch.fail();
            ReportField.deleteReportFields({policy, reports: {[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`]: report}, reportFieldsToUpdate: [fieldKey]});
            await waitForBatchedUpdates();
            // The removed-but-selected option is prepended as disabled, so the optimistic field holds all three options
            const optimisticField = (await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`))?.fieldList?.[fieldKey];
            expect(optimisticField?.values).toEqual(['old', 'A', 'B']);
            expect(optimisticField?.disabledOptions).toEqual([true, true, true]);
            mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the original snapshot and the policy field are restored
            const restoredReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`);
            expect(restoredReport?.fieldList?.[fieldKey]?.values).toEqual(['old']);
            expect(restoredReport?.fieldList?.[fieldKey]?.disabledOptions ?? undefined).toEqual(disabledOptions);
            expect(restoredReport?.fieldList?.[fieldKey]?.value).toBe('old');
            expect(restoredReport?.fieldList?.[fieldKey]?.externalIDs).toEqual(['id-old']);
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`))?.fieldList?.[fieldKey]).toEqual(field);
        });

        it('Deleted a report field from a workspace', async () => {
            const fakePolicy = createRandomPolicy(0);
            const reportFieldName = 'Test Field';
            const reportFieldID = generateFieldID(reportFieldName);
            const reportFieldKey = ReportUtils.getReportFieldKey(reportFieldID);
            const fakeReportField: OnyxValueWithOfflineFeedback<PolicyReportField> = {
                name: reportFieldName,
                type: CONST.REPORT_FIELD_TYPES.TEXT,
                defaultValue: 'Default Value',
                values: [],
                disabledOptions: [],
                fieldID: reportFieldID,
                orderWeight: 1,
                deletable: false,
                keys: [],
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                value: 'default',
                externalIDs: [],
                isTax: false,
            };
            fakePolicy.fieldList = {
                [reportFieldKey]: fakeReportField,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            let policy: OnyxEntry<PolicyType> = await connectToFetchPolicy(fakePolicy.id);

            // check if the report field exists in the policy
            expect(policy?.fieldList).toStrictEqual<PolicyReportFieldWithOfflineFeedback>({
                [reportFieldKey]: fakeReportField,
            });

            ReportField.deleteReportFields({policy, reports: {}, reportFieldsToUpdate: [reportFieldKey]});
            await waitForBatchedUpdates();

            // Check for success data
            mockFetch.resume();
            await waitForBatchedUpdates();

            policy = await connectToFetchPolicy(fakePolicy.id);

            // Check if the policy report field was removed
            expect(policy?.fieldList?.[reportFieldKey]).toBeFalsy();
        });

        it('Deleted a report field from a workspace when API fails', async () => {
            const policyID = Policy.generatePolicyID();
            const fakePolicy = createRandomPolicy(Number(policyID));
            const reportFieldName = 'Test Field';
            const reportFieldID = generateFieldID(reportFieldName);
            const reportFieldKey = ReportUtils.getReportFieldKey(reportFieldID);
            const fakeReportField: OnyxValueWithOfflineFeedback<PolicyReportField> = {
                name: reportFieldName,
                type: CONST.REPORT_FIELD_TYPES.TEXT,
                defaultValue: 'Default Value',
                values: [],
                disabledOptions: [],
                fieldID: reportFieldID,
                orderWeight: 1,
                deletable: false,
                keys: [],
                value: 'default',
                externalIDs: [],
                isTax: false,
            };
            fakePolicy.fieldList = {
                [reportFieldKey]: fakeReportField,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            let policy: OnyxEntry<PolicyType> = await connectToFetchPolicy(policyID);

            // check if the report field exists in the policy
            expect(policy?.fieldList).toStrictEqual<PolicyReportFieldWithOfflineFeedback>({
                [reportFieldKey]: fakeReportField,
            });

            // Check for failure data
            mockFetch.fail();
            ReportField.deleteReportFields({policy, reports: {}, reportFieldsToUpdate: [reportFieldKey]});
            await waitForBatchedUpdates();

            mockFetch.resume();
            await waitForBatchedUpdates();

            policy = await connectToFetchPolicy(policyID);

            // check if the deleted report field was reset in the policy
            expect(policy?.fieldList).toStrictEqual<PolicyReportFieldWithOfflineFeedback>({
                [reportFieldKey]: fakeReportField,
            });
        });

        it('leaves a report field that failed to be created out of the request and keeps its error', async () => {
            // Given a workspace with a field to delete and a field that failed to be created, which is still pending ADD with its error
            const reportFieldToDelete: PolicyReportField = {
                name: 'Field To Delete',
                type: CONST.REPORT_FIELD_TYPES.TEXT,
                defaultValue: 'Default Value',
                values: [],
                disabledOptions: [],
                fieldID: generateFieldID('Field To Delete'),
                orderWeight: 1,
                deletable: true,
                keys: [],
                externalIDs: [],
                isTax: false,
            };
            const failedReportField: OnyxValueWithOfflineFeedback<PolicyReportField> = {
                ...reportFieldToDelete,
                name: 'Failed Field',
                defaultValue: '{field:DoesNotExist}',
                fieldID: generateFieldID('Failed Field'),
                orderWeight: 2,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                errors: {[DateUtils.getMicroseconds()]: 'Formula field {field:DoesNotExist} not recognized'},
            };
            const reportFieldToDeleteKey = ReportUtils.getReportFieldKey(reportFieldToDelete.fieldID);
            const failedReportFieldKey = ReportUtils.getReportFieldKey(failedReportField.fieldID);
            const titleError = 'Invalid report title';
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0),
                errorFields: {fieldList: {[DateUtils.getMicroseconds()]: 'Earlier delete failed', [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: titleError}},
                fieldList: {
                    [reportFieldToDeleteKey]: reportFieldToDelete,
                    [failedReportFieldKey]: failedReportField,
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When the user deletes the other field before dismissing the error
            ReportField.deleteReportFields({policy: fakePolicy, reportFieldsToUpdate: [reportFieldToDeleteKey], reports: {}});
            await waitForBatchedUpdates();

            // Then the failed field isn't sent to the server as a remaining field, because it was never created there
            const body = TestHelper.getFetchMockCalls(WRITE_COMMANDS.DELETE_POLICY_REPORT_FIELD).at(0)?.[1]?.body;
            const reportFields = body instanceof FormData ? body.get('reportFields') : null;
            expect(reportFields).toBe(JSON.stringify([]));

            // Then the failed field keeps its error, so it's still treated as failed until the error is dismissed
            const policy = await connectToFetchPolicy(fakePolicy.id);
            expect(policy?.fieldList?.[reportFieldToDeleteKey]).toBeUndefined();
            expect(policy?.fieldList?.[failedReportFieldKey]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            expect(policy?.fieldList?.[failedReportFieldKey]?.errors).toEqual(failedReportField.errors);
            expect(ReportUtils.isFailedReportFieldAdd(policy?.fieldList?.[failedReportFieldKey])).toBe(true);
            expect(policy?.errorFields?.fieldList).toEqual({[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: titleError});
        });
    });

    describe('updateReportFieldInitialValue', () => {
        it('updates the initial value of a text report field', async () => {
            mockFetch.pause();

            const fakePolicy = createRandomPolicy(0);
            const reportFieldName = 'Test Field';
            const oldInitialValue = 'Old initial value';
            const newInitialValue = 'New initial value';
            const reportFieldID = generateFieldID(reportFieldName);
            const reportFieldKey = ReportUtils.getReportFieldKey(reportFieldID);
            const reportField: PolicyReportField = {
                name: reportFieldName,
                type: CONST.REPORT_FIELD_TYPES.TEXT,
                defaultValue: oldInitialValue,
                values: [],
                disabledOptions: [],
                fieldID: reportFieldID,
                orderWeight: 1,
                deletable: false,
                keys: [],
                externalIDs: [],
                isTax: false,
            };

            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy?.id}`, {...fakePolicy, fieldList: {[reportFieldKey]: reportField}});
            await waitForBatchedUpdates();
            let policy: OnyxEntry<PolicyType> = await connectToFetchPolicy(fakePolicy.id);

            ReportField.updateReportFieldInitialValue({policy, reportFieldID, newInitialValue});
            await waitForBatchedUpdates();

            policy = await connectToFetchPolicy(fakePolicy.id);

            // check if the updated report field was set to the policy
            expect(policy?.fieldList).toStrictEqual<PolicyReportFieldWithOfflineFeedback>({
                [reportFieldKey]: {
                    ...reportField,
                    defaultValue: newInitialValue,
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            });

            // Check for success data
            mockFetch.resume();
            await waitForBatchedUpdates();

            policy = await connectToFetchPolicy(fakePolicy.id);

            // Check if the policy pending action was cleared
            expect(policy?.fieldList?.[reportFieldKey].pendingAction).toBeFalsy();
        });

        it('updates the initial value of a text report field when api returns an error', async () => {
            mockFetch.pause();

            const fakePolicy = createRandomPolicy(0);
            const reportFieldName = 'Test Field';
            const oldInitialValue = 'Old initial value';
            const newInitialValue = 'New initial value';
            const reportFieldID = generateFieldID(reportFieldName);
            const reportFieldKey = ReportUtils.getReportFieldKey(reportFieldID);
            const reportField: PolicyReportField = {
                name: reportFieldName,
                type: CONST.REPORT_FIELD_TYPES.TEXT,
                defaultValue: oldInitialValue,
                values: [],
                disabledOptions: [],
                fieldID: reportFieldID,
                orderWeight: 1,
                deletable: false,
                keys: [],
                externalIDs: [],
                isTax: false,
            };

            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy?.id}`, {...fakePolicy, fieldList: {[reportFieldKey]: reportField}});
            await waitForBatchedUpdates();

            let policy: OnyxEntry<PolicyType> = await connectToFetchPolicy(fakePolicy.id);

            ReportField.updateReportFieldInitialValue({policy, reportFieldID, newInitialValue});
            await waitForBatchedUpdates();

            policy = await connectToFetchPolicy(fakePolicy.id);

            // check if the updated report field was set to the policy
            expect(policy?.fieldList).toStrictEqual<PolicyReportFieldWithOfflineFeedback>({
                [reportFieldKey]: {
                    ...reportField,
                    defaultValue: newInitialValue,
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            });

            // Check for failure data
            mockFetch.fail();
            mockFetch.resume();
            await waitForBatchedUpdates();

            policy = await connectToFetchPolicy(fakePolicy.id);

            // check if the updated report field was reset in the policy
            expect(policy?.fieldList?.[reportFieldKey]).toMatchObject(reportField);
            expect(policy?.fieldList?.[reportFieldKey]?.pendingAction).toBeFalsy();
            expect(policy?.fieldList?.[reportFieldKey]?.errors).toBeTruthy();

            // When the user retries the existing field update with a valid value
            mockFetch.succeed();
            mockFetch.pause();
            ReportField.updateReportFieldInitialValue({policy, reportFieldID, newInitialValue: 'Valid value'});
            await waitForBatchedUpdates();
            policy = await connectToFetchPolicy(fakePolicy.id);

            // Then retry clears the old error optimistically and success keeps it cleared
            expect(policy?.fieldList?.[reportFieldKey]?.errors).toBeFalsy();
            mockFetch.resume();
            await waitForBatchedUpdates();
            policy = await connectToFetchPolicy(fakePolicy.id);
            expect(policy?.fieldList?.[reportFieldKey]?.errors).toBeFalsy();
            expect(policy?.fieldList?.[reportFieldKey]?.defaultValue).toBe('Valid value');
        });

        it('reverts optimistic type to text when new initial value is non-formula', async () => {
            mockFetch.pause();
            Onyx.set(ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM_DRAFT, {});
            await waitForBatchedUpdates();

            const fakePolicy = createRandomPolicy(0);
            const reportFieldName = 'Auto Formula From Text';
            const reportFieldID = generateFieldID(reportFieldName);
            const reportFieldKey = ReportUtils.getReportFieldKey(reportFieldID);

            // Create from TEXT with formula-like initial value -> optimistically becomes FORMULA
            ReportField.createReportField({
                policy: fakePolicy,
                name: reportFieldName,
                type: CONST.REPORT_FIELD_TYPES.TEXT,
                initialValue: '{report:id}',
                listValues: [],
                disabledListValues: [],
                policyReportIDs: [],
            });
            await waitForBatchedUpdates();

            // Now update initial value to non-formula -> should optimistically switch back to TEXT
            ReportField.updateReportFieldInitialValue({policy: fakePolicy, reportFieldID, newInitialValue: 'plain text'});
            await waitForBatchedUpdates();

            const policy = await connectToFetchPolicy(fakePolicy.id);
            expect(policy?.fieldList?.[reportFieldKey]?.type).toBe(CONST.REPORT_FIELD_TYPES.TEXT);
            expect(policy?.fieldList?.[reportFieldKey]?.defaultValue).toBe('plain text');
        });

        it('upgrades optimistic type to formula when text field gets a formula initial value', async () => {
            mockFetch.pause();

            const fakePolicy = createRandomPolicy(0);
            const reportFieldName = 'TextThenFormula';
            const reportFieldID = generateFieldID(reportFieldName);
            const reportFieldKey = ReportUtils.getReportFieldKey(reportFieldID);

            // Start with normal TEXT field
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy?.id}`, {
                ...fakePolicy,
                fieldList: {
                    [reportFieldKey]: {
                        name: reportFieldName,
                        type: CONST.REPORT_FIELD_TYPES.TEXT,
                        target: 'expense',
                        defaultValue: 'hello',
                        values: [],
                        disabledOptions: [],
                        fieldID: reportFieldID,
                        orderWeight: 1,
                        deletable: false,
                        keys: [],
                        externalIDs: [],
                        isTax: false,
                    },
                },
            });
            await waitForBatchedUpdates();

            // Update to a formula-like value -> should become FORMULA optimistically
            ReportField.updateReportFieldInitialValue({policy: fakePolicy, reportFieldID, newInitialValue: '{report:type}'});
            await waitForBatchedUpdates();

            const policy = await connectToFetchPolicy(fakePolicy.id);
            expect(policy?.fieldList?.[reportFieldKey]?.type).toBe(CONST.REPORT_FIELD_TYPES.FORMULA);
            expect(policy?.fieldList?.[reportFieldKey]?.defaultValue).toBe('{report:type}');
        });
    });

    describe('updateReportFieldListValueEnabled', () => {
        it('updates the enabled flag of report field list values', async () => {
            mockFetch.pause();

            const fakePolicy = createRandomPolicy(0);
            const reportFieldName = 'Test Field';
            const valueIndexesTpUpdate = [1, 2];
            const reportFieldID = generateFieldID(reportFieldName);
            const reportFieldKey = ReportUtils.getReportFieldKey(reportFieldID);
            const reportField: PolicyReportField = {
                name: reportFieldName,
                type: CONST.REPORT_FIELD_TYPES.LIST,
                defaultValue: 'Value 2',
                values: ['Value 1', 'Value 2', 'Value 3'],
                disabledOptions: [false, false, true],
                fieldID: reportFieldID,
                orderWeight: 1,
                deletable: false,
                keys: [],
                externalIDs: [],
                isTax: false,
                value: CONST.REPORT_FIELD_TYPES.LIST,
            };

            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy?.id}`, {...fakePolicy, fieldList: {[reportFieldKey]: reportField}});
            await waitForBatchedUpdates();
            let policy: OnyxEntry<PolicyType> = await connectToFetchPolicy(fakePolicy.id);
            ReportField.updateReportFieldListValueEnabled({policy, reportFieldID, valueIndexes: valueIndexesTpUpdate, enabled: false});
            await waitForBatchedUpdates();

            policy = await connectToFetchPolicy(fakePolicy.id);

            // check if the new report field was added to the policy optimistically
            expect(policy?.fieldList).toStrictEqual<PolicyReportFieldWithoutOfflineFeedback>({
                [reportFieldKey]: {
                    ...reportField,
                    defaultValue: '',
                    disabledOptions: [false, true, true],
                },
            });
        });
    });

    describe('addReportFieldListValue', () => {
        it('adds a new value to a report field list', async () => {
            mockFetch.pause();

            const fakePolicy = createRandomPolicy(0);
            const reportFieldName = 'Test Field';
            const reportFieldID = generateFieldID(reportFieldName);
            const reportFieldKey = ReportUtils.getReportFieldKey(reportFieldID);
            const reportField: PolicyReportField = {
                name: reportFieldName,
                type: CONST.REPORT_FIELD_TYPES.LIST,
                defaultValue: 'Value 2',
                values: ['Value 1', 'Value 2', 'Value 3'],
                disabledOptions: [false, false, true],
                fieldID: reportFieldID,
                orderWeight: 1,
                deletable: false,
                keys: [],
                externalIDs: [],
                isTax: false,
                value: CONST.REPORT_FIELD_TYPES.LIST,
            };
            const newListValueName = 'Value 4';

            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy?.id}`, {...fakePolicy, fieldList: {[reportFieldKey]: reportField}});
            await waitForBatchedUpdates();
            let policy: OnyxEntry<PolicyType> = await connectToFetchPolicy(fakePolicy.id);
            ReportField.addReportFieldListValue({policy, reportFieldID, valueName: newListValueName});
            await waitForBatchedUpdates();

            policy = await connectToFetchPolicy(fakePolicy.id);
            // Check if the new report field was added to the policy optimistically
            expect(policy?.fieldList).toStrictEqual<PolicyReportFieldWithoutOfflineFeedback>({
                [reportFieldKey]: {
                    ...reportField,
                    values: [...reportField.values, newListValueName],
                    disabledOptions: [...reportField.disabledOptions, false],
                },
            });
        });
    });

    describe('removeReportFieldListValue', () => {
        it('removes list values from a report field list', async () => {
            mockFetch.pause();

            const reportFieldName = 'Test Field';
            const reportFieldID = generateFieldID(reportFieldName);
            const reportFieldKey = ReportUtils.getReportFieldKey(reportFieldID);
            const reportField: PolicyReportField = {
                name: reportFieldName,
                type: CONST.REPORT_FIELD_TYPES.LIST,
                defaultValue: 'Value 2',
                values: ['Value 1', 'Value 2', 'Value 3'],
                disabledOptions: [false, false, true],
                fieldID: reportFieldID,
                orderWeight: 1,
                deletable: false,
                keys: [],
                externalIDs: [],
                isTax: false,
                value: CONST.REPORT_FIELD_TYPES.LIST,
            };
            const fakePolicy = createRandomPolicy(0);

            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy?.id}`, {...fakePolicy, fieldList: {[reportFieldKey]: reportField}});
            await waitForBatchedUpdates();

            let policy: OnyxEntry<PolicyType> = await connectToFetchPolicy(fakePolicy.id);
            ReportField.removeReportFieldListValue({policy, reportFieldID, valueIndexes: [1, 2]});
            await waitForBatchedUpdates();

            policy = await connectToFetchPolicy(fakePolicy.id);

            // Check if the values were removed from the report field optimistically
            expect(policy?.fieldList).toStrictEqual<PolicyReportFieldWithoutOfflineFeedback>({
                [reportFieldKey]: {
                    ...reportField,
                    defaultValue: '',
                    values: ['Value 1'],
                    disabledOptions: [false],
                },
            });
        });
    });
});
