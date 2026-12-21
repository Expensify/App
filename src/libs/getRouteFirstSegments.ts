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

const MONEY_REQUEST_ACTIONS = Object.values(CONST.IOU.ACTION);

function addFirstSegment(segments: Set<string>, pattern: string): void {
    const segment = /[^/]+/.exec(pattern)?.[0] ?? '';
    if (LITERAL_SEGMENT.test(segment)) {
        segments.add(segment);
        return;
    }

    // Money request routes start with the action (`/:action/:iouType/...`), so each action can start a URL.
    if (segment !== ':action') {
        return;
    }

    for (const action of MONEY_REQUEST_ACTIONS) {
        if (LITERAL_SEGMENT.test(action)) {
            segments.add(action);
        }
    }
}

function hasNestedDynamicPrefix(pattern: string, nestedDynamicPaths: ReadonlySet<string>): boolean {
    for (let slash = pattern.indexOf('/'); slash !== -1; slash = pattern.indexOf('/', slash + 1)) {
        if (nestedDynamicPaths.has(pattern.slice(0, slash))) {
            return true;
        }
    }
    return nestedDynamicPaths.has(pattern);
}

/**
 * Returns the first path segments of the linking config's routes, the dynamic routes that open from the root, the old links New Expensify
 * redirects and every money request action.
 */
function getRouteFirstSegments(): ReadonlySet<string> {
    const segments = new Set<string>();
    const nestedDynamicPaths = new Set<string>();
    for (const {path, entryScreens} of Object.values(DYNAMIC_ROUTES)) {
        if ((entryScreens as readonly string[]).includes('*')) {
            addFirstSegment(segments, path);
        } else {
            nestedDynamicPaths.add(path);
        }
    }

    const screens = (config?.screens ?? {}) as Parameters<typeof createNormalizedConfigs>[1];
    for (const screen of Object.keys(screens)) {
        for (const {pattern} of createNormalizedConfigs(screen, screens, [], [], [])) {
            // These routes only work under a parent, so they can't introduce a first segment.
            if (TAB_ONLY_PATTERNS.has(pattern) || hasNestedDynamicPrefix(pattern, nestedDynamicPaths)) {
                continue;
            }
            addFirstSegment(segments, pattern);
        }
    }

    for (const pattern of Object.keys(oldRoutes)) {
        addFirstSegment(segments, pattern);
    }

    return segments;
}

export default getRouteFirstSegments;
