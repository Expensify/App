// Report-value editors must stop using optimistic workspace fields once their creation fails.
import {render} from '@testing-library/react-native';

import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';

import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {EditRequestNavigatorParamList} from '@libs/Navigation/types';

import DynamicEditReportFieldPage from '@pages/DynamicEditReportFieldPage';
import EditReportFieldDropdown from '@pages/EditReportFieldDropdown';
import EditReportFieldText from '@pages/EditReportFieldText';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import type {Policy, PolicyReportField, Report} from '@src/types/onyx';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React from 'react';

import createMock from '../utils/createMock';

const mockOnyxValues: Record<string, unknown> = {};

jest.mock('@hooks/useOnyx', () => (key: string) => [mockOnyxValues[key]]);
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1}));
jest.mock('@hooks/useDynamicBackPath', () => () => undefined);
jest.mock('@hooks/useReportAttributes', () => ({
    useDerivedReportNameByReportID: () => 'Report',
    useReportName: () => 'Report',
}));
jest.mock('@hooks/useSaveReportField', () => () => jest.fn());
jest.mock('@hooks/usePersonalDetails', () => ({usePersonalDetail: () => [undefined]}));
jest.mock('@hooks/useSubmittedAndForwardedReportActions', () => () => []);
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: jest.fn()}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: ChildrenProps) =>
            children,
);
jest.mock('@components/HeaderWithBackButton', () => () => null);
jest.mock('@components/BlockingViews/FullPageNotFoundView', () => jest.fn(() => null));
jest.mock('@pages/EditReportFieldText', () => jest.fn(() => null));
jest.mock('@pages/EditReportFieldDropdown', () => jest.fn(() => null));
jest.mock('@pages/EditReportFieldDate', () => () => null);

const reportKey = `${ONYXKEYS.COLLECTION.REPORT}1`;
const policyKey = `${ONYXKEYS.COLLECTION.POLICY}2`;
const fieldKey = 'expensify_test';
const props = createMock<PlatformStackScreenProps<EditRequestNavigatorParamList, typeof SCREENS.EDIT_REQUEST.DYNAMIC_REPORT_FIELD>>({
    route: {params: {reportID: '1', policyID: '2', fieldID: 'test'}},
});

describe.each([CONST.REPORT_FIELD_TARGETS.EXPENSE, CONST.REPORT_FIELD_TARGETS.INVOICE])('report-value editor for %s fields', (target) => {
    describe.each([CONST.REPORT_FIELD_TYPES.TEXT, CONST.REPORT_FIELD_TYPES.LIST])('%s field resolution', (type) => {
        let policy: Policy;
        let report: Report;
        let field: PolicyReportField;
        const editor = type === CONST.REPORT_FIELD_TYPES.TEXT ? EditReportFieldText : EditReportFieldDropdown;

        beforeEach(() => {
            jest.clearAllMocks();
            for (const key of Object.keys(mockOnyxValues)) {
                delete mockOnyxValues[key];
            }
            field = createMock<PolicyReportField>({
                fieldID: 'test',
                name: 'Test field',
                type,
                target,
                defaultValue: 'Value',
                values: ['Value'],
                disabledOptions: [false],
            });
            policy = createMock<Policy>({
                id: '2',
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.ADMIN,
                areReportFieldsEnabled: true,
                areInvoiceFieldsEnabled: true,
            });
            report = createMock<Report>({
                reportID: '1',
                policyID: policy.id,
                type: target === CONST.REPORT_FIELD_TARGETS.INVOICE ? CONST.REPORT.TYPE.INVOICE : CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: 1,
            });
            mockOnyxValues[policyKey] = policy;
            mockOnyxValues[reportKey] = report;
        });

        it.each([fieldKey, 'test'])('rejects a failed policy fallback stored under %s', (storageKey) => {
            // Given a failed policy field whose optimistic report copy has been rolled back
            policy.fieldList = {[storageKey]: {...field, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, errors: {save: 'Creation failed'}}};

            // When its report-value editor is opened directly
            render(<DynamicEditReportFieldPage {...props} />);

            // Then the field cannot be saved back onto the report through an editing control
            expect(FullPageNotFoundView).toHaveBeenCalled();
            expect(editor).not.toHaveBeenCalled();
        });

        it('unmounts the editor when pending creation fails', () => {
            // Given an editor opened while the field is still an error-free optimistic addition
            const pendingField = {...field, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD};
            policy.fieldList = {[fieldKey]: pendingField};
            report.fieldList = {[fieldKey]: pendingField};
            const {rerender} = render(<DynamicEditReportFieldPage {...props} />);
            expect(editor).toHaveBeenCalled();
            expect(FullPageNotFoundView).not.toHaveBeenCalled();

            // When creation fails and the report copy disappears while the policy retains row feedback
            mockOnyxValues[policyKey] = {...policy, fieldList: {[fieldKey]: {...pendingField, errors: {save: 'Creation failed'}}}};
            mockOnyxValues[reportKey] = {...report, fieldList: {}};
            jest.clearAllMocks();
            rerender(<DynamicEditReportFieldPage {...props} />);

            // Then the editing control is gone instead of resolving the failed policy fallback
            expect(FullPageNotFoundView).toHaveBeenCalled();
            expect(editor).not.toHaveBeenCalled();
        });

        it.each([false, true])('keeps offline additions and existing fields with update errors editable: %s', (hasUpdateError) => {
            // Given either an error-free offline addition or an existing field whose update failed
            policy.fieldList = {
                [fieldKey]: {
                    ...field,
                    pendingAction: hasUpdateError ? null : CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    errors: hasUpdateError ? {save: 'Update failed'} : undefined,
                },
            };

            // When the editor falls back to the policy's field
            render(<DynamicEditReportFieldPage {...props} />);

            // Then only failed creation is excluded, not pending or correctable fields
            expect(FullPageNotFoundView).not.toHaveBeenCalled();
            expect(editor).toHaveBeenCalled();
        });

        it.each(['report', 'nvp'])('keeps independently saved %s fields editable', (source) => {
            // Given a saved report field that no longer exists on the workspace
            if (source === 'report') {
                report.fieldList = {[fieldKey]: field};
            } else {
                mockOnyxValues[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1`] = {[fieldKey]: field};
            }

            // When the report-value editor resolves the saved value
            render(<DynamicEditReportFieldPage {...props} />);

            // Then filtering policy fields does not remove the report's independent saved field
            expect(FullPageNotFoundView).not.toHaveBeenCalled();
            expect(editor).toHaveBeenCalled();
        });
    });
});
