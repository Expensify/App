import {render} from '@testing-library/react-native';

import {updateCountEnableNewCategories, updateCountFieldMapping} from '@libs/actions/connections/Count';

import CountImportPage from '@pages/workspace/accounting/count/import/CountImportPage';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';
import type {ToggleSettingOptionRowProps} from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {CountConnectionsConfig, CountTagGroup} from '@src/types/onyx/Policy';

import React from 'react';

import createMock from '../utils/createMock';

const POLICY_ID = '1';
const REGION: CountTagGroup = {id: 'group-1', name: 'Region'};
const PROJECT: CountTagGroup = {id: 'group-2', name: 'Project'};

let mockPolicy = createMock<Policy>({});

jest.mock(
    '@components/ConnectionLayout',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/Text', () => () => null);
jest.mock('@pages/workspace/workflows/ToggleSettingsOptionRow', () => jest.fn(() => null));
jest.mock('@pages/workspace/withPolicyConnections', () => (WrappedComponent: React.ComponentType<{policy: Policy}>) => () => <WrappedComponent policy={mockPolicy} />);
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => key,
    })),
);
jest.mock('@libs/actions/connections/Count', () => ({
    clearCountErrorField: jest.fn(),
    updateCountEnableNewCategories: jest.fn(),
    updateCountFieldMapping: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
}));

type CountImportPageProps = React.ComponentProps<typeof CountImportPage>;

function renderPage(tagGroups: CountTagGroup[] | undefined, config: Partial<CountConnectionsConfig> = {}) {
    mockPolicy = createMock<Policy>({id: POLICY_ID, connections: {count: {config, data: {tagGroups}}}});
    render(<CountImportPage {...createMock<CountImportPageProps>({})} />);
}

/** Reads the toggle rows the page rendered last, keyed by their title */
function getRowsByTitle() {
    const rows: Record<string, ToggleSettingOptionRowProps> = {};
    for (const [props] of jest.mocked(ToggleSettingOptionRow).mock.calls) {
        if (props.title) {
            rows[props.title] = props;
        }
    }
    return rows;
}

describe('CountImportPage', () => {
    beforeEach(() => {
        jest.mocked(ToggleSettingOptionRow).mockClear();
        jest.mocked(updateCountEnableNewCategories).mockClear();
        jest.mocked(updateCountFieldMapping).mockClear();
    });

    it('shows a row per tag group, with nothing imported until the admin turns it on', () => {
        // Given a COUNT sync that returned two tag groups, and an admin who only turned on Project
        renderPage([REGION, PROJECT], {coding: {fieldMappings: {[PROJECT.id]: CONST.COUNT_MAPPING_VALUE.TAG}}});

        // When the page renders
        const rows = getRowsByTitle();

        // Then the chart of accounts is locked on, new accounts stay off by default, and each tag group shows under its
        // COUNT name, on only when the admin chose to import it
        expect(Object.keys(rows)).toEqual(['workspace.accounting.accounts', 'workspace.count.enableNewAccountsTitle', REGION.name, PROJECT.name]);
        expect(rows['workspace.accounting.accounts']).toMatchObject({isActive: true, disabled: true});
        expect(rows['workspace.count.enableNewAccountsTitle']?.isActive).toBe(false);
        expect(rows[REGION.name]?.isActive).toBe(false);
        expect(rows[PROJECT.name]?.isActive).toBe(true);
    });

    it('leaves out the tag group section when COUNT has no tag groups', () => {
        // Given a COUNT workspace without tag groups
        renderPage(undefined);

        // When the page renders
        const rows = getRowsByTitle();

        // Then only the account rows show, since there's nothing else to import
        expect(Object.keys(rows)).toEqual(['workspace.accounting.accounts', 'workspace.count.enableNewAccountsTitle']);
    });

    it('imports a tag group as tags when the admin turns it on', () => {
        // Given a tag group that isn't imported
        renderPage([REGION]);

        // When the admin turns it on
        getRowsByTitle()[REGION.name]?.onToggle(true);

        // Then COUNT imports it as tags, with no previous mapping to restore if the update fails
        expect(updateCountFieldMapping).toHaveBeenCalledWith(POLICY_ID, REGION.id, CONST.COUNT_MAPPING_VALUE.TAG, undefined);
    });

    it('stops importing a tag group when the admin turns it off', () => {
        // Given a tag group that imports as tags
        renderPage([REGION], {coding: {fieldMappings: {[REGION.id]: CONST.COUNT_MAPPING_VALUE.TAG}}});

        // When the admin turns it off
        getRowsByTitle()[REGION.name]?.onToggle(false);

        // Then the mapping is saved as not imported, and goes back to tags if the update fails
        expect(updateCountFieldMapping).toHaveBeenCalledWith(POLICY_ID, REGION.id, CONST.COUNT_MAPPING_VALUE.NONE, CONST.COUNT_MAPPING_VALUE.TAG);
    });

    it('enables newly imported accounts when the admin turns the toggle on', () => {
        // Given new COUNT accounts that aren't enabled as categories
        renderPage(undefined, {enableNewCategories: false});

        // When the admin turns the toggle on
        getRowsByTitle()['workspace.count.enableNewAccountsTitle']?.onToggle(true);

        // Then the setting is saved, and goes back to off if the update fails
        expect(updateCountEnableNewCategories).toHaveBeenCalledWith(POLICY_ID, true, false);
    });
});
