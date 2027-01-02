import DebugUtils from '@libs/DebugUtils';
import findFocusedRouteWithOnyxTabGuard from '@libs/Navigation/helpers/findFocusedRouteWithOnyxTabGuard';
import getPathFromState from '@libs/Navigation/helpers/getPathFromState';
import getStateFromPath from '@libs/Navigation/helpers/getStateFromPath';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {NavigationState, PartialState} from '@react-navigation/native';

import {findFocusedRoute} from '@react-navigation/native';

const REPORT_ID = '12345';
const REPORT_ACTION_ID = '67890';
const TRANSACTION_ID = '54321';

type DebugScreenCase = {
    screen: string;
    params: Record<string, string>;
    path: string;
    tabs: Array<{name: string; path: string}>;
};

const debugScreens: DebugScreenCase[] = [
    {
        screen: SCREENS.DEBUG.REPORT,
        params: {reportID: REPORT_ID},
        path: ROUTES.DEBUG_REPORT.getRoute(REPORT_ID),
        tabs: [
            {name: CONST.DEBUG.DETAILS, path: ROUTES.DEBUG_REPORT_TAB_DETAILS.getRoute(REPORT_ID)},
            {name: CONST.DEBUG.JSON, path: ROUTES.DEBUG_REPORT_TAB_JSON.getRoute(REPORT_ID)},
            {name: CONST.DEBUG.REPORT_ACTIONS, path: ROUTES.DEBUG_REPORT_TAB_ACTIONS.getRoute(REPORT_ID)},
        ],
    },
    {
        screen: SCREENS.DEBUG.REPORT_ACTION,
        params: {reportID: REPORT_ID, reportActionID: REPORT_ACTION_ID},
        path: ROUTES.DEBUG_REPORT_ACTION.getRoute(REPORT_ID, REPORT_ACTION_ID),
        tabs: [
            {name: CONST.DEBUG.DETAILS, path: ROUTES.DEBUG_REPORT_ACTION_TAB_DETAILS.getRoute(REPORT_ID, REPORT_ACTION_ID)},
            {name: CONST.DEBUG.JSON, path: ROUTES.DEBUG_REPORT_ACTION_TAB_JSON.getRoute(REPORT_ID, REPORT_ACTION_ID)},
            {name: CONST.DEBUG.REPORT_ACTION_PREVIEW, path: ROUTES.DEBUG_REPORT_ACTION_TAB_PREVIEW.getRoute(REPORT_ID, REPORT_ACTION_ID)},
        ],
    },
    {
        screen: SCREENS.DEBUG.TRANSACTION,
        params: {transactionID: TRANSACTION_ID},
        path: ROUTES.DEBUG_TRANSACTION.getRoute(TRANSACTION_ID),
        tabs: [
            {name: CONST.DEBUG.DETAILS, path: ROUTES.DEBUG_TRANSACTION_TAB_DETAILS.getRoute(TRANSACTION_ID)},
            {name: CONST.DEBUG.JSON, path: ROUTES.DEBUG_TRANSACTION_TAB_JSON.getRoute(TRANSACTION_ID)},
            {name: CONST.DEBUG.TRANSACTION_VIOLATIONS, path: ROUTES.DEBUG_TRANSACTION_TAB_VIOLATIONS.getRoute(TRANSACTION_ID)},
        ],
    },
    {
        screen: SCREENS.DEBUG.TRANSACTION_VIOLATION,
        params: {transactionID: TRANSACTION_ID, index: '0'},
        path: ROUTES.DEBUG_TRANSACTION_VIOLATION.getRoute(TRANSACTION_ID, '0'),
        tabs: [
            {name: CONST.DEBUG.DETAILS, path: ROUTES.DEBUG_TRANSACTION_VIOLATION_TAB_DETAILS.getRoute(TRANSACTION_ID, '0')},
            {name: CONST.DEBUG.JSON, path: ROUTES.DEBUG_TRANSACTION_VIOLATION_TAB_JSON.getRoute(TRANSACTION_ID, '0')},
        ],
    },
];

function buildDebugState(screen: string, params: Record<string, string>, tab?: string): PartialState<NavigationState> {
    return {
        routes: [
            {
                name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR,
                state: {
                    routes: [
                        {
                            name: SCREENS.RIGHT_MODAL.DEBUG,
                            state: {
                                routes: [{name: screen, params, ...(tab ? {state: {routes: [{name: tab}]}} : {})}],
                            },
                        },
                    ],
                },
            },
        ],
    };
}

describe.each(debugScreens)('$screen tab linking', ({screen, params, path, tabs}) => {
    it('preserves identifiers when the default tab mounts after opening the parent link', () => {
        // Given a Debug link whose identifiers initially belong only to the parent screen
        const state = getStateFromPath(path);

        // When the default Details tab mounts without copying the parent parameters
        const mountedPath = getPathFromState(buildDebugState(screen, params, CONST.DEBUG.DETAILS));

        // Then reloading that URL must still select the original entity
        expect(findFocusedRouteWithOnyxTabGuard(state)).toMatchObject({name: screen, params});
        expect(getPathFromState(buildDebugState(screen, params))).toBe(`/${path}`);
        expect(mountedPath).toBe(`/${path}/details`);
        expect(findFocusedRouteWithOnyxTabGuard(getStateFromPath(mountedPath))).toMatchObject({name: screen, params});
    });

    it.each(tabs)('round trips the $name tab with identifiers only on the parent', ({name, path: tabPath}) => {
        // Given the state produced by switching Debug tabs without child parameters
        const state = buildDebugState(screen, params, name);

        // When browser history serializes the state and a reload parses it again
        const serializedPath = getPathFromState(state);
        const restoredState = getStateFromPath(serializedPath);

        // Then the full helper URL, original entity, and selected tab must agree
        expect(serializedPath).toBe(`/${tabPath}`);
        expect(findFocusedRouteWithOnyxTabGuard(restoredState)).toMatchObject({name: screen, params});
        expect(findFocusedRoute(restoredState)?.name).toBe(name);
        expect(getPathFromState(restoredState)).toBe(serializedPath);
    });
});

describe('Report Details linking', () => {
    it('opens Report Details rather than the Debug Details tab', () => {
        // Given a report details link sharing its details path with Debug tabs
        const path = `/r/${REPORT_ID}/details`;

        // When the link is parsed using the production linking configuration
        const state = getStateFromPath(path);

        // Then Report Details must take precedence and retain the report ID
        expect(findFocusedRoute(state)).toMatchObject({name: SCREENS.REPORT_DETAILS.DYNAMIC_ROOT, params: {reportID: REPORT_ID}});
    });
});

describe('Debug Details query parameters', () => {
    it.each([
        {field: 'writeCapability', values: ['admins', 'all']},
        {field: 'created', values: ['2026-01-01 10:00:00', '2026-02-02 10:00:00']},
    ])('uses the first repeated $field value without losing the report', ({field, values}) => {
        // Given the Details URL generated after opening Debug through the parent screen
        const path = getPathFromState(buildDebugState(SCREENS.DEBUG.REPORT, {reportID: REPORT_ID}, CONST.DEBUG.DETAILS));
        const query = values.map((value) => `${field}=${encodeURIComponent(value)}`).join('&');

        // When the user appends repeated parameters and reloads the page
        const state = getStateFromPath(`${path}?${query}`);
        const details = findFocusedRoute(state);

        // Then the selector receives the ordered values while the parent retains the real report ID
        expect(findFocusedRouteWithOnyxTabGuard(state)).toMatchObject({name: SCREENS.DEBUG.REPORT, params: {reportID: REPORT_ID}});
        expect(details).toMatchObject({name: CONST.DEBUG.DETAILS, params: {[field]: values}});
        expect(DebugUtils.getFieldValueFromRouteParams(details?.params, field)).toBe(values.at(0));
    });

    it.each([
        {
            field: 'writeCapability',
            value: 'admins',
            pickerPath: DYNAMIC_ROUTES.DETAILS_CONSTANT_PICKER.getRoute('report', 'writeCapability', 'admins'),
            pickerScreen: SCREENS.DEBUG.DYNAMIC_DETAILS_CONSTANT_PICKER_PAGE,
        },
        {
            field: 'created',
            value: '2026-01-01 10:00:00',
            pickerPath: DYNAMIC_ROUTES.DETAILS_DATE_TIME_PICKER.getRoute('created', '2026-01-01 10:00:00'),
            pickerScreen: SCREENS.DEBUG.DYNAMIC_DETAILS_DATE_TIME_PICKER_PAGE,
        },
    ])('preserves the report when opening and returning from the $field picker', ({field, value, pickerPath, pickerScreen}) => {
        // Given a picker opened from the generated Debug Details URL
        const detailsPath = getPathFromState(buildDebugState(SCREENS.DEBUG.REPORT, {reportID: REPORT_ID}, CONST.DEBUG.DETAILS));
        const pickerState = getStateFromPath(`${detailsPath}/${pickerPath}`);

        // When the picker returns its selection as a Details query parameter
        const returnState = getStateFromPath(`${detailsPath}?${field}=${encodeURIComponent(value)}`);

        // Then both destinations retain the report and the selection reaches the Details selector
        expect(findFocusedRoute(pickerState)).toMatchObject({name: pickerScreen, params: {reportID: REPORT_ID, fieldName: field, fieldValue: value}});
        expect(findFocusedRouteWithOnyxTabGuard(returnState)).toMatchObject({name: SCREENS.DEBUG.REPORT, params: {reportID: REPORT_ID}});
        expect(findFocusedRoute(returnState)?.name).toBe(CONST.DEBUG.DETAILS);
        expect(DebugUtils.getFieldValueFromRouteParams(findFocusedRoute(returnState)?.params, field)).toBe(value);
    });

    it.each([
        {path: ROUTES.DEBUG_REPORT_ACTION_CREATE.getRoute(REPORT_ID), screen: SCREENS.DEBUG.REPORT_ACTION_CREATE, params: {reportID: REPORT_ID}},
        {path: ROUTES.DEBUG_TRANSACTION_VIOLATION_CREATE.getRoute(TRANSACTION_ID), screen: SCREENS.DEBUG.TRANSACTION_VIOLATION_CREATE, params: {transactionID: TRANSACTION_ID}},
    ])('keeps the create screen distinct from tab and entity routes: $screen', ({path, screen, params}) => {
        // Given a create link that shares its prefix with the Actions or Violations tab
        // When it is parsed using the production linking configuration
        const state = getStateFromPath(path);

        // Then the static create screen must win over a parameterized entity route
        expect(findFocusedRoute(state)).toMatchObject({name: screen, params});
        expect(getPathFromState(state)).toBe(`/${path}`);
    });
});
