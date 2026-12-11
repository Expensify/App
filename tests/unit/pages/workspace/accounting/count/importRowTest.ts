import type {LocaleContextProps} from '@components/LocaleContextProvider';

import Navigation from '@navigation/Navigation';

import {getAccountingIntegrationData} from '@pages/workspace/accounting/utils';

import CONST from '@src/CONST';
import type {TranslationParameters, TranslationPaths} from '@src/languages/types';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import createMock from '../../../../../utils/createMock';

const POLICY_ID = 'policy123';

const EXISTING_CONNECTIONS = {sageIntacct: false, qbd: false, certinia: false, rillet: false, dualEntry: false, campfire: false};

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Translation parameters are required by the production callback signature; this stub intentionally returns only the key.
const mockTranslate: LocaleContextProps['translate'] = <TPath extends TranslationPaths>(path: TPath, ...parameters: TranslationParameters<TPath>): string => path;

function getCountIntegrationData(tagGroups?: Array<{id: string; name: string}>) {
    const policy = createMock<Policy>({id: POLICY_ID, connections: {count: {data: {tagGroups}}}});
    return getAccountingIntegrationData(CONST.POLICY.CONNECTIONS.NAME.COUNT, POLICY_ID, mockTranslate, EXISTING_CONNECTIONS, {policy});
}

describe('COUNT Import row', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('opens the COUNT Import page', () => {
        // Given a workspace connected to COUNT
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        const integrationData = getCountIntegrationData();

        // When the admin presses the Import row on the Connections page
        integrationData?.onImportPagePress();

        // Then the Import page opens, so the row is no longer a dead end
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.POLICY_ACCOUNTING_COUNT_IMPORT.getRoute(POLICY_ID));
    });

    it('covers the new accounts toggle and every tag group toggle', () => {
        // Given a workspace whose COUNT sync returned two tag groups
        // When the Connections page reads which settings the Import row covers
        const integrationData = getCountIntegrationData([
            {id: 'group-1', name: 'Region'},
            {id: 'group-2', name: 'Project'},
        ]);

        // Then every toggle on the Import page is covered, so a pending change or a failed update on any of them shows
        // on the Import row
        expect(integrationData?.subscribedImportSettings).toEqual([
            CONST.COUNT_CONFIG.ENABLE_NEW_CATEGORIES,
            `${CONST.COUNT_CONFIG.FIELD_MAPPING_PREFIX}group-1`,
            `${CONST.COUNT_CONFIG.FIELD_MAPPING_PREFIX}group-2`,
        ]);
    });
});
