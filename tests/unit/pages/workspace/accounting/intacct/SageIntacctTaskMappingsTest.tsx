import {act, render} from '@testing-library/react-native';

import Accordion from '@components/Accordion';
import ConnectionLayout from '@components/ConnectionLayout';
import FullscreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import type {LocaleContextProps} from '@components/LocaleContextProvider';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import SelectionScreen from '@components/SelectionScreen';

import usePolicy from '@hooks/usePolicy';
import usePolicyConnectionsPrefetch from '@hooks/usePolicyConnectionsPrefetch';

import {getAccountingIntegrationData} from '@pages/workspace/accounting/utils';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {updateSageIntacctMappingValue} from '@userActions/connections/SageIntacct';

import CONST from '@src/CONST';
import type {TranslationParameters, TranslationPaths} from '@src/languages/types';
import type {Policy} from '@src/types/onyx';
import type {SageIntacctMappingName, SageIntacctMappingType} from '@src/types/onyx/Policy';

import type {ComponentType, ReactNode} from 'react';

import React from 'react';

import createMock from '../../../../../utils/createMock';

jest.mock('@pages/workspace/withPolicy', () => (Component: ComponentType) => Component);
jest.mock('@components/ConnectionLayout', () => jest.fn(({children}: {children: ReactNode}) => children));
jest.mock('@components/Accordion', () => jest.fn(() => null));
jest.mock('@components/RenderHTML', () => jest.fn(() => null));
jest.mock('@components/OfflineWithFeedback', () => jest.fn(({children}: {children: ReactNode}) => children));
jest.mock('@components/MenuItem/presets/MenuItemField', () => jest.fn(() => null));
jest.mock('@components/FullscreenLoadingIndicator', () => jest.fn(() => null));
jest.mock('@components/SelectionScreen', () => jest.fn(() => null));
jest.mock('@pages/workspace/workflows/ToggleSettingsOptionRow', () => jest.fn(() => null));
jest.mock('@hooks/usePolicy', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/usePolicyConnectionsPrefetch', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useResponsiveLayout', () => ({__esModule: true, default: () => ({shouldUseNarrowLayout: false})}));
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useLocalize', () => {
    const {COST_TYPES} = jest.requireActual<{default: typeof CONST}>('@src/CONST').default.SAGE_INTACCT_CONFIG.MAPPINGS;
    return {
        __esModule: true,
        default: () => ({
            translate: (key: string, mappingName?: string) => {
                if (key !== 'workspace.intacct.mappingTitle') {
                    return key;
                }
                return mappingName === COST_TYPES ? 'cost types' : mappingName;
            },
        }),
    };
});
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {goBack: jest.fn(), navigate: jest.fn()}}));
jest.mock('@userActions/connections/SageIntacct', () => ({
    clearSageIntacctErrorField: jest.fn(),
    updateSageIntacctBillable: jest.fn(),
    updateSageIntacctMappingValue: jest.fn(),
}));

type MappingPageProps = {policy: Policy; route: {params: {policyID: string; mapping: SageIntacctMappingName}}};

const {MAPPINGS} = CONST.SAGE_INTACCT_CONFIG;
const {TAG, NONE, REPORT_FIELD} = CONST.SAGE_INTACCT_MAPPING_VALUE;

const SageIntacctImportPage = require<{default: ComponentType<{policy: Policy}>}>('@pages/workspace/accounting/intacct/import/SageIntacctImportPage').default;
const SageIntacctToggleMappingsPage = require<{default: ComponentType<MappingPageProps>}>('@pages/workspace/accounting/intacct/import/SageIntacctToggleMappingsPage').default;
const SageIntacctMappingsTypePage = require<{default: ComponentType<Omit<MappingPageProps, 'policy'>>}>('@pages/workspace/accounting/intacct/import/SageIntacctMappingsTypePage').default;

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- The production callback signature requires the parameters, and this stub only returns the key.
const mockTranslate: LocaleContextProps['translate'] = <TPath extends TranslationPaths>(path: TPath, ...parameters: TranslationParameters<TPath>): string => path;

function buildPolicy(mappings: Partial<SageIntacctMappingType>, availableDimensions = {tasks: true, costTypes: true}): Policy {
    return createMock<Policy>({
        id: '1',
        connections: {
            intacct: {
                config: {mappings, export: {}},
                data: {availableDimensions},
            },
        },
    });
}

function getMappingRows() {
    return jest
        .mocked(MenuItemField)
        .mock.calls.map(([{name}]) => name)
        .filter((name) => name !== 'workspace.intacct.userDefinedDimensions');
}

function openTogglePage(mapping: SageIntacctMappingName, policy: Policy) {
    render(
        <SageIntacctToggleMappingsPage
            policy={policy}
            route={{params: {policyID: '1', mapping}}}
        />,
    );
    const switchRow = jest.mocked(ToggleSettingOptionRow).mock.calls.at(-1)?.[0];
    if (!switchRow) {
        throw new Error('Expected the import switch to render');
    }
    return switchRow;
}

describe('Sage Intacct tasks and cost types', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(usePolicyConnectionsPrefetch).mockReturnValue({isFetchNeeded: false, hasBeenFetched: true});
    });

    describe('SageIntacctImportPage', () => {
        const standardRows = ['Departments', 'Classes', 'Locations', 'Customers', 'Projects'];

        it.each([
            ['no sync has checked the dimensions yet', undefined, standardRows],
            ['the company uses neither', {tasks: false, costTypes: false}, standardRows],
            ['the company uses tasks only', {tasks: true, costTypes: false}, [...standardRows, 'Tasks']],
            ['the company uses both', {tasks: true, costTypes: true}, [...standardRows, 'Tasks', 'Cost types']],
        ])('shows the rows the company can use when %s', (_description, availableDimensions, expectedRows) => {
            // Given what the last sync found out about the company's dimensions
            const policy = createMock<Policy>({id: '1', connections: {intacct: {config: {mappings: {projects: TAG}, export: {}}, data: {availableDimensions}}}});

            // When an admin opens the import settings
            render(<SageIntacctImportPage policy={policy} />);

            // Then only the dimensions the company has are listed, so admins can't turn on an import that does nothing
            expect(getMappingRows()).toEqual(expectedRows);
        });
    });

    describe('SageIntacctToggleMappingsPage', () => {
        it.each([
            [MAPPINGS.TASKS, {projects: NONE}, 'workspace.intacct.tasksRequireProjects'],
            [MAPPINGS.TASKS, {projects: REPORT_FIELD}, 'workspace.intacct.tasksRequireProjects'],
            [MAPPINGS.COST_TYPES, {projects: TAG}, 'workspace.intacct.costTypesRequireTasks'],
            [MAPPINGS.COST_TYPES, {projects: TAG, tasks: NONE}, 'workspace.intacct.costTypesRequireTasks'],
        ])('locks %s when the mappings are %j', (mapping, mappings, expectedSubtitle) => {
            // Given a mapping whose parent isn't imported as tags
            // When an admin opens its page
            const switchRow = openTogglePage(mapping, buildPolicy(mappings));

            // Then the switch is off and locked, and says what to import first, because the server would reject the change
            expect(switchRow.isActive).toBe(false);
            expect(switchRow.disabled).toBe(true);
            expect(switchRow.subtitle).toBe(expectedSubtitle);
        });

        it.each([
            [MAPPINGS.TASKS, {projects: TAG}, 'workspace.intacct.tasksDescription'],
            [MAPPINGS.COST_TYPES, {projects: TAG, tasks: TAG}, 'workspace.intacct.costTypesDescription'],
        ])('lets admins turn on %s when the mappings are %j', (mapping, mappings, expectedSubtitle) => {
            // Given a mapping that was never set, whose parent is imported as tags
            const switchRow = openTogglePage(mapping, buildPolicy(mappings));

            // Then the switch is off, and explains that the lists are combined before the admin turns it on
            expect(switchRow.isActive).toBe(false);
            expect(switchRow.disabled).toBe(false);
            expect(switchRow.subtitle).toBe(expectedSubtitle);

            // When the admin turns it on
            act(() => {
                switchRow.onToggle(true);
            });

            // Then it's imported as tags, and there's no "Displayed as" option because tags are the only choice
            expect(updateSageIntacctMappingValue).toHaveBeenCalledWith('1', mapping, TAG, mappings);
            expect(Accordion).not.toHaveBeenCalled();
        });

        it('lets admins turn off tasks even when projects are no longer tags', () => {
            // Given tasks left on without project tags, which another client can save
            const policy = buildPolicy({projects: NONE, tasks: TAG});

            // When an admin opens the page to turn tasks off
            const switchRow = openTogglePage(MAPPINGS.TASKS, policy);

            // Then the switch isn't locked, so the admin isn't stuck with a setting they can't change
            expect(switchRow.isActive).toBe(true);
            expect(switchRow.disabled).toBe(false);
        });

        it('blocks the page when the company does not have the dimension', () => {
            // Given a company that uses tasks but not cost types
            // When an admin opens the cost types page from a link
            openTogglePage(MAPPINGS.COST_TYPES, buildPolicy({projects: TAG, tasks: TAG}, {tasks: true, costTypes: false}));

            // Then the page isn't available, like its row on the import page
            expect(jest.mocked(ConnectionLayout).mock.calls.at(-1)?.[0].shouldBeForceBlocked).toBe(true);
        });

        it('waits for the connection data before deciding that the page is not available', () => {
            // Given a workspace whose connections are still loading, because only the active workspace has them at startup
            jest.mocked(usePolicyConnectionsPrefetch).mockReturnValue({isFetchNeeded: true, hasBeenFetched: undefined});

            // When an admin opens the tasks page from a link
            render(
                <SageIntacctToggleMappingsPage
                    policy={createMock<Policy>({id: '1', areConnectionsEnabled: true})}
                    route={{params: {policyID: '1', mapping: MAPPINGS.TASKS}}}
                />,
            );

            // Then it shows as loading, because a "not found" page would be wrong for a company that uses tasks
            expect(FullscreenLoadingIndicator).toHaveBeenCalled();
            expect(ConnectionLayout).not.toHaveBeenCalled();
        });

        it('keeps the other mappings on by default with their display options', () => {
            // Given a project mapping with no saved value
            const policy = buildPolicy({});

            // When an admin opens its page
            const switchRow = openTogglePage(MAPPINGS.PROJECTS, policy);

            // Then it still counts as imported, never locks, and keeps its "Displayed as" option
            expect(switchRow.isActive).toBe(true);
            expect(switchRow.disabled).toBe(false);
            expect(switchRow.subtitle).toBeUndefined();
            expect(Accordion).toHaveBeenCalled();
        });
    });

    describe('SageIntacctMappingsTypePage', () => {
        it.each([
            [MAPPINGS.PROJECTS, false],
            [MAPPINGS.TASKS, true],
            [MAPPINGS.COST_TYPES, true],
        ])('blocks the display options of %s: %s', (mapping, isBlocked) => {
            // Given a company with every dimension imported as tags
            jest.mocked(usePolicy).mockReturnValue(buildPolicy({projects: TAG, tasks: TAG, costTypes: TAG}));

            // When an admin opens the display options from a link
            render(<SageIntacctMappingsTypePage route={{params: {policyID: '1', mapping}}} />);

            // Then tasks and cost types are blocked, because the server only accepts them as tags
            expect(jest.mocked(SelectionScreen).mock.calls.at(-1)?.[0].shouldBeBlocked).toBe(isBlocked);
        });
    });

    describe('Import row on the Connections page', () => {
        it.each([
            [{tasks: true, costTypes: true}, [MAPPINGS.TASKS, MAPPINGS.COST_TYPES]],
            [{tasks: false, costTypes: false}, []],
        ])('covers the mappings admins can reach when the company has %j', (availableDimensions, expectedMappings) => {
            // Given what the last sync found out about the company's dimensions
            const policy = buildPolicy({projects: TAG}, availableDimensions);

            // When the Connections page reads which settings the Import row covers
            const integrationData = getAccountingIntegrationData(
                CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT,
                '1',
                mockTranslate,
                {sageIntacct: true, qbd: false, certinia: false, rillet: false, dualEntry: false, campfire: false},
                {policy},
            );

            // Then hidden mappings are left out, so an old error can't leave a red dot that no page can clear
            const coveredMappings = (integrationData?.subscribedImportSettings ?? []).filter((setting) => setting === MAPPINGS.TASKS || setting === MAPPINGS.COST_TYPES);
            expect(coveredMappings).toEqual(expectedMappings);
            expect(integrationData?.subscribedImportSettings).toContain(MAPPINGS.PROJECTS);
        });
    });
});
