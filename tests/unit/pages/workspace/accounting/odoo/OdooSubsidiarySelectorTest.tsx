import {render} from '@testing-library/react-native';

import OdooSubsidiarySelector from '@pages/workspace/accounting/odoo/OdooSubsidiarySelector';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import React from 'react';

import createRandomPolicy from '../../../../../utils/collections/policies';

// Capture the selection screen props so the tests can check the empty state without rendering the list
let mockShouldShowListEmptyContent: boolean | undefined;
let mockSearchValue = '';

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({})}));
jest.mock('@hooks/useSelectionListSearch', () => (data: unknown[]) => ({filteredData: mockSearchValue ? [] : data, textInputOptions: {value: mockSearchValue}}));
jest.mock('@libs/actions/connections/Odoo', () => ({clearOdooErrorField: jest.fn(), updateOdooSubsidiary: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn()}));
jest.mock('@pages/workspace/withPolicyConnections', () => (Component: React.ComponentType) => Component);
jest.mock('@components/SelectionScreen', () => ({shouldShowListEmptyContent}: {shouldShowListEmptyContent?: boolean}) => {
    mockShouldShowListEmptyContent = shouldShowListEmptyContent;
    return null;
});

function renderSelector() {
    const policy: Policy = {
        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The selector only reads the company list and the selected company, so the rest of the connection config is left out.
        connections: {
            [CONST.POLICY.CONNECTIONS.NAME.ODOO]: {config: {subsidiaryID: 'company-1'}, data: {subsidiaries: [{id: 'company-1', name: 'Company One', currency: 'USD'}]}},
        } as Policy['connections'],
    };
    // @ts-expect-error - withPolicyConnections is mocked out, so the page only needs the policy
    render(<OdooSubsidiarySelector policy={policy} />);
}

describe('OdooSubsidiarySelector', () => {
    beforeEach(() => {
        mockShouldShowListEmptyContent = undefined;
        mockSearchValue = '';
    });

    it('shows the no-companies state when nothing is searched', () => {
        // Given the company picker with no search entered
        // When it renders
        renderSelector();

        // Then the empty state stays available, so a connection without companies tells the admin to add one in Odoo
        expect(mockShouldShowListEmptyContent).toBe(true);
    });

    it('hides the no-companies state while a search matches nothing', () => {
        // Given an admin searching for a company that doesn't exist
        mockSearchValue = 'Missing company';

        // When the picker renders the empty search result
        renderSelector();

        // Then the no-companies state is hidden, because the companies exist and only the search found none
        expect(mockShouldShowListEmptyContent).toBe(false);
    });
});
