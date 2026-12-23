import {config} from '@libs/Navigation/linkingConfig/config';

import NAVIGATORS from '@src/NAVIGATORS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

describe('ReportSettingsColumns route and navigation', () => {
    describe('ROUTES.REPORT_SETTINGS_COLUMNS', () => {
        it('should have the correct route pattern', () => {
            expect(ROUTES.REPORT_SETTINGS_COLUMNS.route).toBe('r/:reportID/settings/columns');
        });

        it('should generate the correct path with getRoute', () => {
            const reportID = '123456';
            expect(ROUTES.REPORT_SETTINGS_COLUMNS.getRoute(reportID)).toBe(`r/${reportID}/settings/columns`);
        });

        it('should include workspace context when customizing fields for an unreported expense', () => {
            // Given an unreported expense whose fields come from the workspace it would move to, not from its Self-DM report
            const context = {policyID: '222', transactionID: '333'};

            // When building the Customize fields route for that expense
            const route = ROUTES.REPORT_SETTINGS_COLUMNS.getRoute('111', true, context);

            // Then the route carries the workspace and expense, so the picker can show that workspace's fields
            expect(route).toBe('r/111/settings/columns?isCustomizeFields=true&policyID=222&transactionID=333');
        });

        it('should generate unique paths for different report IDs', () => {
            const route1 = ROUTES.REPORT_SETTINGS_COLUMNS.getRoute('111');
            const route2 = ROUTES.REPORT_SETTINGS_COLUMNS.getRoute('222');
            expect(route1).not.toBe(route2);
            expect(route1).toBe('r/111/settings/columns');
            expect(route2).toBe('r/222/settings/columns');
        });
    });

    describe('SCREENS.REPORT_SETTINGS.COLUMNS', () => {
        it('should have the correct screen name', () => {
            expect(SCREENS.REPORT_SETTINGS.COLUMNS).toBe('Report_Settings_Columns');
        });

        it('should be a unique screen name within REPORT_SETTINGS', () => {
            const screenNames = Object.values(SCREENS.REPORT_SETTINGS);
            const uniqueNames = new Set(screenNames);
            expect(uniqueNames.size).toBe(screenNames.length);
        });
    });

    describe('linkingConfig', () => {
        it('should map COLUMNS screen to the correct route path', () => {
            const rightModalConfig = config?.screens?.[NAVIGATORS.RIGHT_MODAL_NAVIGATOR];
            const reportSettingsConfig =
                typeof rightModalConfig === 'object' && rightModalConfig !== null && 'screens' in rightModalConfig
                    ? rightModalConfig.screens?.[SCREENS.RIGHT_MODAL.REPORT_SETTINGS]
                    : undefined;
            const reportSettingsScreens =
                typeof reportSettingsConfig === 'object' && reportSettingsConfig !== null && 'screens' in reportSettingsConfig ? reportSettingsConfig.screens : undefined;
            const columnsConfig =
                typeof reportSettingsScreens === 'object' && reportSettingsScreens !== null && SCREENS.REPORT_SETTINGS.COLUMNS in reportSettingsScreens
                    ? reportSettingsScreens[SCREENS.REPORT_SETTINGS.COLUMNS]
                    : undefined;
            const columnsPath = typeof columnsConfig === 'object' && columnsConfig !== null && 'path' in columnsConfig ? columnsConfig.path : undefined;

            expect(columnsPath).toBe(ROUTES.REPORT_SETTINGS_COLUMNS.route);
        });
    });

    describe('ModalStackNavigator registration', () => {
        it('should have ReportSettingsModalStackNavigator exported', () => {
            const navigators = require<Record<string, unknown>>('@libs/Navigation/AppNavigator/ModalStackNavigators/index');

            expect(navigators.ReportSettingsModalStackNavigator).toBeDefined();
        });
    });
});
