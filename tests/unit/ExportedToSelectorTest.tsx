import {render} from '@testing-library/react-native';

import ExportedToSelector from '@components/Search/FilterComponents/ExportedToSelector';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type IconAsset from '@src/types/utils/IconAsset';

import type {ReactElement, ReactNode} from 'react';

import React from 'react';

import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const mockOnChange = jest.fn();
const mockIcon = jest.fn<null, [{src: IconAsset}]>(() => null);
const mockTranslate = translateLocal;
const mockIcons = {
    NetSuiteSquare: () => null,
    Export: () => null,
    Table: () => null,
    TablePencil: () => null,
};
const mockMultiSelect = jest.fn<
    ReactNode,
    [
        {
            items: Array<{text: string; value: string; leftElement?: ReactElement; accessibilityLabel?: string}>;
            value: Array<{text: string; value: string}>;
            onChange: (items: Array<{text: string; value: string}>) => void;
        },
    ]
>(() => null);

const mockPolicies = {
    [`${ONYXKEYS.COLLECTION.POLICY}1`]: {id: '1', connections: {[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {lastSync: {isConnected: true}}}},
};

jest.mock('@components/Search/FilterComponents/MultiSelect', () => (props: Parameters<typeof mockMultiSelect>[0]) => mockMultiSelect(props));
jest.mock('@components/Icon', () => (props: {src: IconAsset}) => mockIcon(props));
jest.mock('@hooks/useCombinedExportTemplates', () => () => [{templateName: 'custom-netsuite', name: 'NetSuite', type: 'integrations'}]);
jest.mock('@hooks/useOnyx', () => () => [mockPolicies]);
jest.mock('@hooks/useLocalize', () => () => ({localeCompare: (left: string, right: string) => left.localeCompare(right), translate: mockTranslate}));
jest.mock('@hooks/useTheme', () => () => ({icon: '#000000'}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useStyleUtils', () => () => ({getWidthAndHeightStyle: () => ({}), getAvatarBorderStyle: () => ({})}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => mockIcons}));

describe('ExportedToSelector', () => {
    beforeAll(() => {
        IntlStore.load(CONST.LOCALES.DEFAULT);
        return waitForBatchedUpdates();
    });

    it('keeps names unchanged while selecting integration and template values separately', () => {
        // Given a workspace with an integration and template both named NetSuite
        // When opening the picker with the template selected
        render(
            <ExportedToSelector
                value={['template:NetSuite']}
                policyID={undefined}
                onChange={mockOnChange}
            />,
        );
        const props = mockMultiSelect.mock.calls.at(-1)?.[0];

        // Then retain both choices with their existing names and icons
        expect(props?.items.map(({text, value}) => ({text, value}))).toEqual([
            {text: 'NetSuite', value: 'NetSuite'},
            {text: 'NetSuite', value: 'template:NetSuite'},
        ]);
        expect(props?.items.every(({leftElement}) => leftElement !== undefined)).toBe(true);
        expect(props?.items.map(({accessibilityLabel}) => accessibilityLabel)).toEqual(['NetSuite, integration', 'NetSuite, export template']);
        expect(props?.value.map(({value}) => value)).toEqual(['template:NetSuite']);
        props?.onChange(props.items);
        expect(mockOnChange).toHaveBeenCalledWith(['NetSuite', 'template:NetSuite']);
    });

    it('distinguishes saved integrations from templates outside the connected workspace', () => {
        // Given saved integrations with and without a known logo outside the selected workspace
        render(
            <ExportedToSelector
                value={['NetSuite', 'COUNT', 'template:NetSuite']}
                policyID={{value: ['2'], isNegated: false}}
                onChange={mockOnChange}
            />,
        );

        // When the picker shows the saved selections alongside any available template
        const items = mockMultiSelect.mock.calls.at(-1)?.[0].items ?? [];
        mockIcon.mockClear();
        for (const item of items) {
            if (item.leftElement) {
                render(item.leftElement);
            }
        }

        // Then use the integration logo and the neutral export icon alongside the distinct template icon
        expect(items.map(({accessibilityLabel}) => accessibilityLabel)).toEqual(['COUNT, integration', 'NetSuite, export template', 'NetSuite, integration']);
        expect(mockIcon.mock.calls.map(([{src}]) => src)).toEqual([mockIcons.Export, mockIcons.TablePencil, mockIcons.NetSuiteSquare]);
    });
});
