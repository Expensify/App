import {act, render} from '@testing-library/react-native';

import Button from '@components/Button';
import WorkArrangementSelector from '@components/WorkArrangementSelector';

import Navigation from '@libs/Navigation/Navigation';

import PolicyWorkArrangementPage from '@pages/workspace/distanceRates/PolicyWorkArrangementPage';
import FieldsInitialValuePage from '@pages/workspace/fields/FieldsInitialValuePage';
import ReportFieldsInitialListValuePicker from '@pages/workspace/reports/InitialListValueSelector/ReportFieldsInitialListValuePicker';

import {setPolicyWorkArrangement} from '@userActions/Policy/DistanceRate';
import {updateReportFieldInitialValue} from '@userActions/Policy/ReportField';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type {PropsWithChildren} from 'react';

import React from 'react';

import createMock from '../utils/createMock';

const POLICY_ID = 'policy1';

let mockPolicyData: Record<string, unknown> | undefined;

jest.mock('@components/Button', () =>
    Object.assign(
        jest.fn(() => null),
        {Text: () => null, KeyboardShortcut: () => null},
    ),
);
jest.mock('@components/FixedFooter', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => jest.fn(() => null));
jest.mock('@components/OfflineWithFeedback', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@components/ScreenWrapper', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@components/ScrollView', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@components/Text', () => jest.fn(() => null));
jest.mock('@components/WorkArrangementSelector', () => jest.fn(() => null));
jest.mock('@hooks/useAutoFocusInput', () => jest.fn(() => ({inputCallbackRef: jest.fn()})));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@hooks/useOnyx', () => jest.fn(() => [mockPolicyData]));
jest.mock('@hooks/usePermissions', () => jest.fn(() => ({isBetaEnabled: () => true})));
jest.mock('@hooks/useReviewWorkspaceSettingsTaskCompletion', () => jest.fn(() => () => undefined));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => new Proxy({}, {get: () => ({})})));
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn()}));
jest.mock('@pages/workspace/AccessOrNotFoundWrapper', () => ({
    __esModule: true,
    default: ({children, shouldBeBlocked}: PropsWithChildren<{shouldBeBlocked?: boolean}>) => (shouldBeBlocked ? null : children),
}));
jest.mock('@pages/workspace/reports/InitialListValueSelector/ReportFieldsInitialListValuePicker', () => jest.fn(() => null));
jest.mock('@userActions/Policy/DistanceRate', () => ({clearPolicyCommuterExclusionsErrors: jest.fn(), setPolicyWorkArrangement: jest.fn()}));
jest.mock('@userActions/Policy/ReportField', () => ({updateReportFieldInitialValue: jest.fn()}));

describe('workspace default pages with a Save button', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('PolicyWorkArrangementPage', () => {
        const selectorProps = () => jest.mocked(WorkArrangementSelector).mock.lastCall?.[0];
        const saveProps = () => jest.mocked(Button).mock.lastCall?.[0];
        const renderPage = () => {
            mockPolicyData = {isOfficeWorkArrangement: true, storedIsOfficeWorkArrangement: undefined, isHomeAndOfficeMethod: true};
            render(<PolicyWorkArrangementPage {...createMock<React.ComponentProps<typeof PolicyWorkArrangementPage>>({route: {params: {policyID: POLICY_ID}}})} />);
        };

        it('saves the picked arrangement only when Save is pressed', () => {
            // Given an office-based workspace
            renderPage();
            expect(selectorProps()?.isOffice).toBe(true);
            expect(saveProps()?.isDisabled).toBe(true);

            // When the admin picks remote
            act(() => selectorProps()?.onSelect(false));

            // Then remote is shown as picked, Save is a large enabled button and nothing is saved yet
            expect(selectorProps()?.isOffice).toBe(false);
            expect(saveProps()?.isDisabled).toBe(false);
            expect(saveProps()?.size).toBe(CONST.BUTTON_SIZE.LARGE);
            expect(setPolicyWorkArrangement).not.toHaveBeenCalled();
            expect(Navigation.goBack).not.toHaveBeenCalled();

            // When the admin presses Save
            act(() => saveProps()?.onPress?.());

            // Then remote is saved once and the page closes
            expect(setPolicyWorkArrangement).toHaveBeenCalledTimes(1);
            expect(setPolicyWorkArrangement).toHaveBeenCalledWith(POLICY_ID, false, undefined);
            expect(Navigation.goBack).toHaveBeenCalledTimes(1);
        });

        it('disables Save again when the saved arrangement is picked', () => {
            // Given an office-based workspace where the admin picked remote
            renderPage();
            act(() => selectorProps()?.onSelect(false));

            // When the admin picks office-based again
            act(() => selectorProps()?.onSelect(true));

            // Then Save is disabled and pressing it saves nothing
            expect(saveProps()?.isDisabled).toBe(true);
            act(() => saveProps()?.onPress?.());
            expect(setPolicyWorkArrangement).not.toHaveBeenCalled();
            expect(Navigation.goBack).not.toHaveBeenCalled();
        });
    });

    describe('FieldsInitialValuePage for a list field', () => {
        const pickerProps = () => jest.mocked(ReportFieldsInitialListValuePicker).mock.lastCall?.[0];
        const renderPage = (values: string[], disabledOptions: boolean[], defaultValue: string) => {
            const policy = createMock<Policy>({
                id: POLICY_ID,
                fieldList: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention -- report field keys are prefixed with expensify_
                    expensify_region: {
                        fieldID: 'region',
                        name: 'Region',
                        type: CONST.REPORT_FIELD_TYPES.LIST,
                        target: CONST.REPORT_FIELD_TARGETS.EXPENSE,
                        values,
                        disabledOptions,
                        defaultValue,
                    },
                },
            });
            render(
                <FieldsInitialValuePage
                    policy={policy}
                    policyID={POLICY_ID}
                    reportFieldID="region"
                    featureName={CONST.POLICY.MORE_FEATURES.ARE_REPORT_FIELDS_ENABLED}
                    expectedTarget={CONST.REPORT_FIELD_TARGETS.EXPENSE}
                    testID="FieldsInitialValuePage"
                />,
            );
            return policy;
        };

        it('saves the picked value only when Save is pressed', () => {
            // Given a list field whose initial value is North
            const policy = renderPage(['East', 'North'], [false, false], 'North');
            expect(pickerProps()?.value).toBe('North');
            expect(pickerProps()?.confirmButtonOptions?.isDisabled).toBe(true);

            // When the admin picks East
            act(() => pickerProps()?.onValueChange('East'));

            // Then East is shown as picked and nothing is saved yet
            expect(pickerProps()?.value).toBe('East');
            expect(pickerProps()?.confirmButtonOptions?.isDisabled).toBe(false);
            expect(updateReportFieldInitialValue).not.toHaveBeenCalled();

            // When the admin presses Save
            act(() => pickerProps()?.confirmButtonOptions?.onConfirm?.());

            // Then East is saved once and the page closes
            expect(updateReportFieldInitialValue).toHaveBeenCalledTimes(1);
            expect(updateReportFieldInitialValue).toHaveBeenCalledWith(expect.objectContaining({policy, reportFieldID: 'region', newInitialValue: 'East'}));
            expect(Navigation.goBack).toHaveBeenCalledTimes(1);
        });

        it('clears the initial value when the saved value is tapped and Save is pressed', () => {
            // Given a list field whose initial value is North
            renderPage(['East', 'North'], [false, false], 'North');

            // When the admin taps North again and presses Save
            act(() => pickerProps()?.onValueChange('North'));
            expect(pickerProps()?.value).toBe('');
            act(() => pickerProps()?.confirmButtonOptions?.onConfirm?.());

            // Then the initial value is saved as empty
            expect(updateReportFieldInitialValue).toHaveBeenCalledWith(expect.objectContaining({newInitialValue: ''}));
        });

        it('hides Save when the field has no enabled values', () => {
            // Given a list field whose only value is disabled
            // When the page opens
            renderPage(['East'], [true], '');

            // Then there is no Save button
            expect(pickerProps()?.confirmButtonOptions?.showButton).toBe(false);
        });
    });
});
