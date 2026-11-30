import type {Route} from '@src/ROUTES';

const REPORT_ID_ROUTE_SEGMENTS = ['r', 'e', 'search/r', 'search/view'];

function escapeForRegExp(value: string): string {
    return value.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function replaceReportIDInRoutePath(path: string, oldReportID: string, newReportID: string): string {
    const pattern = new RegExp(`(^|/)(${REPORT_ID_ROUTE_SEGMENTS.map(escapeForRegExp).join('|')})/${escapeForRegExp(oldReportID)}(?=$|[/?#])`, 'g');
    return path.replaceAll(pattern, `$1$2/${newReportID}`);
}

/**
 * Swaps a report ID in a route while preserving the route shape and any nested backTo context.
 *
 * Only known report-route segments are changed so unrelated IDs are left untouched. If the route has an encoded
 * backTo query param, that route is rewritten recursively as well.
 */
function replaceReportIDInPath(path: Route, oldReportID: string, newReportID: string): Route;
function replaceReportIDInPath(path: string, oldReportID: string, newReportID: string): string;
function replaceReportIDInPath(path: string, oldReportID: string, newReportID: string): string {
    const hashIndex = path.indexOf('#');
    const hash = hashIndex === -1 ? '' : path.slice(hashIndex);
    const pathWithoutHash = hashIndex === -1 ? path : path.slice(0, hashIndex);
    const queryIndex = pathWithoutHash.indexOf('?');
    const pathname = queryIndex === -1 ? pathWithoutHash : pathWithoutHash.slice(0, queryIndex);
    const query = queryIndex === -1 ? '' : pathWithoutHash.slice(queryIndex + 1);

    const updatedPathname = replaceReportIDInRoutePath(pathname, oldReportID, newReportID);
    if (!query) {
        return `${updatedPathname}${hash}`;
    }

    const params = new URLSearchParams(query);
    const backTo = params.get('backTo');
    if (!backTo) {
        return `${updatedPathname}?${query}${hash}`;
    }

    const updatedBackTo = replaceReportIDInPath(backTo, oldReportID, newReportID);
    if (updatedBackTo === backTo) {
        return `${updatedPathname}?${query}${hash}`;
    }

    params.set('backTo', updatedBackTo);
    return `${updatedPathname}?${params.toString()}${hash}`;
}

export default replaceReportIDInPath;
