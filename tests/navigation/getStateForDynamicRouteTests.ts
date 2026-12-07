import getStateForDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/getStateForDynamicRoute';

import type * as Routes from '@src/ROUTES';
import {DYNAMIC_ROUTES} from '@src/ROUTES';

jest.mock('@libs/Navigation/linkingConfig/config', () => {
    const {DYNAMIC_ROUTES: actualDynamicRoutes} = jest.requireActual<typeof Routes>('@src/ROUTES');
    return {
        normalizedConfigs: {
            TestNavigator: {
                path: actualDynamicRoutes.VERIFY_ACCOUNT.path,
                routeNames: ['Wrapper', 'TargetScreen'],
                parse: {amount: () => -1},
            },
            TargetScreen: {
                path: actualDynamicRoutes.VERIFY_ACCOUNT.path,
                routeNames: ['Wrapper', 'TargetScreen'],
                parse: {amount: (value: string) => Number(value) + 1},
            },
            SingleNavigator: {
                path: actualDynamicRoutes.TWO_FACTOR_AUTH_ROOT.path,
                routeNames: ['Root'],
            },
        },
    };
});

const KEY_TEST = 'VERIFY_ACCOUNT';
const KEY_SINGLE = 'TWO_FACTOR_AUTH_ROOT';
const KEY_UNKNOWN = 'TWO_FACTOR_AUTH_VERIFY';

describe('getStateForDynamicRoute', () => {
    it.each(['hasOwnProperty', 'toString', 'constructor', '__proto__'])('preserves the unconfigured query parameter %s', (key) => {
        // Given a query key that collides with an inherited parser property
        const path = `/some/path/${DYNAMIC_ROUTES.VERIFY_ACCOUNT.path}?${key}=x&amount=41`;

        // When the leaf's configured parser runs alongside the unknown query parameter
        const result = getStateForDynamicRoute(path, KEY_TEST);

        // Then only the explicitly configured amount is converted
        expect(result.routes.at(0)).toMatchObject({state: {routes: [{name: 'TargetScreen', params: {[key]: 'x', amount: 42}}]}});
    });

    it('preserves query strings when the leaf has no parser configuration', () => {
        // Given a screen without a parse map and query values that must stay strings
        const path = `/some/path/${DYNAMIC_ROUTES.TWO_FACTOR_AUTH_ROOT.path}?amount=41&hasOwnProperty=x`;

        // When the dynamic route attaches those values to the leaf
        const result = getStateForDynamicRoute(path, KEY_SINGLE);

        // Then the missing parser map does not throw or convert the values
        expect(result.routes.at(0)).toMatchObject({name: 'Root', params: {amount: '41', hasOwnProperty: 'x'}});
    });

    it.each([
        {parentParams: {amount: '41'}, query: ''},
        {parentParams: {amount: 42}, query: ''},
        {parentParams: {amount: 0}, query: '?amount=41'},
    ])('applies only the leaf parser to string params: %j', ({parentParams, query}) => {
        // Given a leaf parser that changes its input and differs from the ancestor parser
        const path = `/some/path/${DYNAMIC_ROUTES.VERIFY_ACCOUNT.path}${query}`;

        // When parent and query params are attached to that leaf
        const result = getStateForDynamicRoute(path, KEY_TEST, parentParams);

        // Then strings are parsed once, query params take precedence, and numbers are not parsed again
        expect(result.routes.at(0)).toMatchObject({state: {routes: [{name: 'TargetScreen', params: {amount: 42}}]}});
    });

    it('should build correctly nested state for multi-level route', () => {
        const path = `/some/path/${DYNAMIC_ROUTES.VERIFY_ACCOUNT.path}`;

        const result = getStateForDynamicRoute(path, KEY_TEST);

        expect(result).toEqual({
            routes: [
                {
                    name: 'Wrapper',
                    state: {
                        index: 0,
                        routes: [
                            {
                                name: 'TargetScreen',
                                path,
                            },
                        ],
                    },
                },
            ],
        });
    });

    it('should build flat state for single-level route', () => {
        const path = `/some/path/${DYNAMIC_ROUTES.TWO_FACTOR_AUTH_ROOT.path}`;
        const result = getStateForDynamicRoute(path, KEY_SINGLE);

        expect(result).toEqual({
            routes: [
                {
                    name: 'Root',
                    path,
                },
            ],
        });
    });

    it('should throw error when route configuration is not found', () => {
        const path = `/some/path/${DYNAMIC_ROUTES.TWO_FACTOR_AUTH_VERIFY.path}`;

        expect(() => getStateForDynamicRoute(path, KEY_UNKNOWN)).toThrow("No route configuration found for dynamic route 'TWO_FACTOR_AUTH_VERIFY'");
    });

    it('should handle different path format but same structure', () => {
        const path = `/another/different/path/${DYNAMIC_ROUTES.VERIFY_ACCOUNT.path}`;
        const result = getStateForDynamicRoute(path, KEY_TEST);

        const rootRoute = result.routes.at(0);
        const leafRoute = rootRoute && 'state' in rootRoute && rootRoute.state ? rootRoute.state.routes.at(0) : undefined;
        expect(leafRoute && 'path' in leafRoute ? leafRoute.path : undefined).toBe(path);
    });

    it('should correctly structure state property in parent nodes', () => {
        const path = `/${DYNAMIC_ROUTES.VERIFY_ACCOUNT.path}`;
        const result = getStateForDynamicRoute(path, KEY_TEST);

        const parentNode = result.routes.at(0);
        expect(parentNode).toHaveProperty('state');

        const state = parentNode && 'state' in parentNode ? parentNode.state : undefined;
        expect(state?.index).toBe(0);
        expect(Array.isArray(state?.routes)).toBe(true);
    });

    it('should inherit parent route params on the leaf node', () => {
        const path = `/r/12345/settings/${DYNAMIC_ROUTES.VERIFY_ACCOUNT.path}`;
        const parentParams = {reportID: '12345'};
        const result = getStateForDynamicRoute(path, KEY_TEST, parentParams);

        const rootRoute = result.routes.at(0);
        const leafRoute = rootRoute && 'state' in rootRoute && rootRoute.state ? rootRoute.state.routes.at(0) : undefined;
        expect(leafRoute && 'params' in leafRoute ? leafRoute.params : undefined).toEqual(parentParams);
    });

    it('should not include params on the leaf node when neither parentRouteParams nor query params are provided', () => {
        const path = `/some/path/${DYNAMIC_ROUTES.VERIFY_ACCOUNT.path}`;
        const result = getStateForDynamicRoute(path, KEY_TEST);

        const rootRoute = result.routes.at(0);
        if (!rootRoute || rootRoute.name !== 'Wrapper' || !('state' in rootRoute) || !rootRoute.state) {
            throw new Error('Expected the dynamic route to contain the Wrapper state');
        }

        const leafRoute = rootRoute.state.routes.at(0);
        if (!leafRoute || !('path' in leafRoute) || leafRoute.name !== 'TargetScreen' || leafRoute.path !== path) {
            throw new Error('Expected the dynamic route to contain the TargetScreen leaf');
        }

        expect(leafRoute).not.toHaveProperty('params');
    });

    it('should merge parent route params with query params', () => {
        const path = `/r/12345/settings/${DYNAMIC_ROUTES.VERIFY_ACCOUNT.path}?country=US`;
        const parentParams = {reportID: '12345'};
        const result = getStateForDynamicRoute(path, KEY_TEST, parentParams);

        const rootRoute = result.routes.at(0);
        const leafRoute = rootRoute && 'state' in rootRoute && rootRoute.state ? rootRoute.state.routes.at(0) : undefined;
        expect(leafRoute && 'params' in leafRoute ? leafRoute.params : undefined).toEqual({reportID: '12345', country: 'US'});
    });

    describe('undefined params are filtered out (optional path params absent)', () => {
        it('does not include the key when an optional path param is undefined', () => {
            const path = `/r/12345/${DYNAMIC_ROUTES.VERIFY_ACCOUNT.path}`;
            const parentParams = {reportID: '12345', accountID: undefined};
            const result = getStateForDynamicRoute(path, KEY_TEST, parentParams);

            const rootRoute = result.routes.at(0);
            const leafRoute = rootRoute && 'state' in rootRoute && rootRoute.state ? rootRoute.state.routes.at(0) : undefined;
            const leafParams = leafRoute && 'params' in leafRoute ? leafRoute.params : undefined;
            expect(leafParams).toEqual({reportID: '12345'});
            expect(leafParams).not.toHaveProperty('accountID');
        });

        it('returns no params when all parent params are undefined and there are no query params', () => {
            const path = `/r/12345/${DYNAMIC_ROUTES.VERIFY_ACCOUNT.path}`;
            const parentParams = {accountID: undefined};
            const result = getStateForDynamicRoute(path, KEY_TEST, parentParams);

            const rootRoute = result.routes.at(0);
            if (!rootRoute || rootRoute.name !== 'Wrapper' || !('state' in rootRoute) || !rootRoute.state) {
                throw new Error('Expected the dynamic route to contain the Wrapper state');
            }

            const leafRoute = rootRoute.state.routes.at(0);
            if (!leafRoute || !('path' in leafRoute) || leafRoute.name !== 'TargetScreen' || leafRoute.path !== path) {
                throw new Error('Expected the dynamic route to contain the TargetScreen leaf');
            }

            expect(leafRoute).not.toHaveProperty('params');
        });

        it('keeps defined params and drops undefined ones in mixed scenario', () => {
            const path = `/r/12345/${DYNAMIC_ROUTES.VERIFY_ACCOUNT.path}?country=US`;
            const parentParams = {reportID: '12345', extraneous: undefined};
            const result = getStateForDynamicRoute(path, KEY_TEST, parentParams);

            const rootRoute = result.routes.at(0);
            const leafRoute = rootRoute && 'state' in rootRoute && rootRoute.state ? rootRoute.state.routes.at(0) : undefined;
            expect(leafRoute && 'params' in leafRoute ? leafRoute.params : undefined).toEqual({reportID: '12345', country: 'US'});
        });
    });
});
