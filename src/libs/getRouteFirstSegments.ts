/**
 * Lists the first path segments of every URL New Expensify opens, so the host it shares with Expensify Classic can tell its paths apart.
 * The app reads them at runtime, and the web build runs this file in Node to give them to the service worker.
 */
import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';

import createNormalizedConfigs from './Navigation/helpers/createNormalizedConfigs';
import {config} from './Navigation/linkingConfig/config';
import oldRoutes from './Navigation/linkingConfig/OldRoutes';

// The segments go into regular expressions, so anything else, such as a parameter or a wildcard, is left out
const LITERAL_SEGMENT = /^[A-Za-z0-9_-]+$/;

// Tab screens whose paths only exist inside their parent route
const TAB_ONLY_PATTERNS = new Set<string>([CONST.TAB.RECEIPT_PARTNERS.ALL, CONST.TAB.RECEIPT_PARTNERS.LINKED, CONST.TAB.RECEIPT_PARTNERS.OUTSTANDING]);

function getFirstSegment(pattern: string): string {
    return pattern.split('/').find(Boolean) ?? '';
}

/**
 * Returns the first path segments of the linking config's routes, the dynamic routes that open from the root, the old links New Expensify
 * redirects and every money request action, sorted and without duplicates.
 */
function getRouteFirstSegments(): string[] {
    const dynamicRoutes = Object.values(DYNAMIC_ROUTES).map(({path, entryScreens}) => ({path, opensFromRoot: (entryScreens as readonly string[]).includes('*')}));
    const rootDynamicPaths = dynamicRoutes.filter(({opensFromRoot}) => opensFromRoot).map(({path}) => path);
    const nestedDynamicPaths = new Set<string>(dynamicRoutes.filter(({opensFromRoot}) => !opensFromRoot).map(({path}) => path));
    const screens = (config?.screens ?? {}) as Parameters<typeof createNormalizedConfigs>[1];

    const routePatterns = Object.keys(screens)
        .flatMap((screen) => createNormalizedConfigs(screen, screens, [], [], []))
        .map(({pattern}) => pattern)
        // Dynamic routes that need a parent screen only exist appended to it, so they don't start a URL
        .filter((pattern) => {
            const parts = pattern.split('/');
            return !TAB_ONLY_PATTERNS.has(pattern) && !parts.some((part, index) => nestedDynamicPaths.has(parts.slice(0, index + 1).join('/')));
        });

    const segments = [...routePatterns, ...rootDynamicPaths, ...Object.keys(oldRoutes)].flatMap((pattern) => {
        const segment = getFirstSegment(pattern);
        // Money request routes start with the action (`/:action/:iouType/...`), so every action is a first segment
        return segment === ':action' ? Object.values(CONST.IOU.ACTION) : [segment];
    });
    return [...new Set(segments.filter((segment) => LITERAL_SEGMENT.test(segment)))].sort();
}

export default getRouteFirstSegments;
