import {act, render} from '@testing-library/react-native';

import {updateNetSuiteCustomLists, updateNetSuiteCustomSegments} from '@libs/actions/connections/NetSuiteCommands';
import Navigation from '@libs/Navigation/Navigation';

import NetSuiteCustomFieldMappingPicker from '@pages/workspace/accounting/netsuite/import/NetSuiteImportCustomFieldNew/NetSuiteCustomFieldMappingPicker';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type {ComponentType, ReactNode} from 'react';

import React from 'react';

import createMock from '../../../../../utils/createMock';

const mockSaveButton = jest.fn<null, [{onPress: () => void; isDisabled: boolean}]>(() => null);
jest.mock('@pages/workspace/withPolicyConnections', () => (Component: ComponentType) => Component);
jest.mock(
    '@components/ConnectionLayout',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock(
    '@components/FixedFooter',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock('@components/Form/FormProvider', () => () => null);
jest.mock('@components/Form/InputWrapper', () => () => null);
jest.mock('@components/TextInput', () => () => null);
jest.mock('@components/Button', () => {
    const MockButton = (props: {onPress: () => void; isDisabled: boolean}) => mockSaveButton(props);
    MockButton.Text = () => null;
    MockButton.KeyboardShortcut = () => null;
    return {__esModule: true, default: MockButton};
});
jest.mock('@pages/workspace/accounting/netsuite/import/NetSuiteImportCustomFieldNew/NetSuiteCustomFieldMappingPicker', () => jest.fn(() => null));
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@hooks/useAutoFocusInput', () => ({__esModule: true, default: () => ({inputCallbackRef: () => null})}));
jest.mock('@libs/Localize', () => ({translatePlainTextOrKey: (key: string) => key}));
jest.mock('@libs/PolicyUtils', () => ({settingsPendingAction: () => undefined}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {goBack: jest.fn()}}));
jest.mock('@libs/actions/connections/NetSuiteCommands', () => ({updateNetSuiteCustomLists: jest.fn(), updateNetSuiteCustomSegments: jest.fn()}));
const Page = require<{
    default: ComponentType<{policy: Policy; route: {params: {policyID: string; importCustomField: string; fieldName: string; valueIndex: number}}}>;
}>('@pages/workspace/accounting/netsuite/import/NetSuiteImportCustomFieldEdit').default;

const lists = [
    {listName: 'First', internalID: '1', transactionFieldID: 'list', mapping: CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG},
    {listName: 'Other', internalID: '2', transactionFieldID: 'other', mapping: CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG},
];
const segments = [
    {segmentName: 'First', internalID: '1', scriptID: 'segment', mapping: CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG},
    {segmentName: 'Other', internalID: '2', scriptID: 'other', mapping: CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG},
];
describe('NetSuite custom-field mapping edit Save', () => {
    beforeEach(() => jest.clearAllMocks());
    it.each([
        [CONST.NETSUITE_CONFIG.IMPORT_CUSTOM_FIELDS.CUSTOM_LISTS, updateNetSuiteCustomLists, lists],
        [CONST.NETSUITE_CONFIG.IMPORT_CUSTOM_FIELDS.CUSTOM_SEGMENTS, updateNetSuiteCustomSegments, segments],
    ] as const)('%s stages mapping and updates only the targeted record on Save', (kind, action, records) => {
        // Given: two existing records; only the first mapping is being edited.
        const policy = createMock<Policy>({id: '1', connections: {netsuite: {options: {config: {syncOptions: {customLists: lists, customSegments: segments}}}}}});
        render(
            <Page
                policy={policy}
                route={{params: {policyID: '1', importCustomField: kind, fieldName: 'mapping', valueIndex: 0}}}
            />,
        );
        expect(mockSaveButton.mock.lastCall?.[0].isDisabled).toBe(true);
        // When: report fields is chosen, then saved twice during navigation.
        act(() => jest.mocked(NetSuiteCustomFieldMappingPicker).mock.lastCall?.[0].onInputChange?.(CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD));
        expect(action).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(jest.mocked(NetSuiteCustomFieldMappingPicker).mock.lastCall?.[0].value).toBe(CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD);
        expect(mockSaveButton.mock.lastCall?.[0].isDisabled).toBe(false);
        act(() => mockSaveButton.mock.lastCall?.[0].onPress());
        act(() => mockSaveButton.mock.lastCall?.[0].onPress());
        // Then: only the targeted record changes; the old array and pending key remain intact.
        expect(action).toHaveBeenCalledTimes(1);
        expect(action).toHaveBeenCalledWith(
            '1',
            [{...records[0], mapping: CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD}, records[1]],
            records,
            `${kind}_0`,
            CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
        );
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });
});
