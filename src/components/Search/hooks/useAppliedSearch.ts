/** Selects accepted applied queries before parsing; navigation and local editor drafts are not commit sources. */
import createAppliedSearchCoordinator from '@libs/AppliedSearch/createAppliedSearchCoordinator';
import type {SearchDestination} from '@libs/AppliedSearch/createAppliedSearchCoordinator';
import type {AppliedSearchQuery} from '@libs/AppliedSearch/types';
import Navigation from '@libs/Navigation/Navigation';

import {useEffect, useLayoutEffect, useState, useSyncExternalStore} from 'react';

type AppliedSearchRoute = AppliedSearchQuery & {
    routeKey?: string;
    navigatorKey?: string;
    searchScope?: string;
    searchWorkspace?: string;
    appliedSearchOperation?: string;
};

type AppliedSearchCoordinator = ReturnType<typeof createAppliedSearchCoordinator>;

function getAppliedSearchScope(accountID: number, route: AppliedSearchRoute) {
    // Query text and hash must never be identities. Keyless routes get an identity carried in their params.
    const identity = route.searchKey ? `view:${route.searchKey}` : `query:${route.searchScope ?? route.routeKey}`;
    return `${accountID}:${JSON.stringify([route.searchWorkspace ?? '', identity])}`;
}

function useAppliedSearch(accountID: number, route: AppliedSearchRoute, suppliedCoordinator?: AppliedSearchCoordinator) {
    const [coordinator] = useState(() => suppliedCoordinator ?? createAppliedSearchCoordinator());
    const scope = getAppliedSearchScope(accountID, route);
    const destination: SearchDestination | undefined = route.routeKey && route.navigatorKey ? {accountID, scope, routeKey: route.routeKey, navigatorKey: route.navigatorKey} : undefined;
    const commit = useSyncExternalStore(coordinator.subscribe, () => coordinator.getCommit(scope));

    // Until the remaining entry points migrate, untagged local navigation must still work. It is not
    // republished as an Apply, and only a subsequently accepted revision may supersede that navigation.
    const routeSignature = JSON.stringify([scope, route.q, route.rawQuery]);
    const [observedRoute, setObservedRoute] = useState({signature: routeSignature, scope, ignoredRevision: 0});
    let ignoredRevision = observedRoute.ignoredRevision;
    if (observedRoute.signature !== routeSignature) {
        const isProjection = route.appliedSearchOperation?.endsWith(JSON.stringify([route.q, route.rawQuery ?? null])) ?? false;
        if (!isProjection) {
            ignoredRevision = commit?.revision ?? 0;
        } else if (observedRoute.scope !== scope) {
            ignoredRevision = 0;
        }
        setObservedRoute({signature: routeSignature, scope, ignoredRevision});
    }
    const accepted = commit && commit.revision > ignoredRevision ? commit : undefined;

    useLayoutEffect(() => {
        coordinator.setDestination(destination);
    }, [coordinator, destination]);

    useEffect(() => {
        const stopListening = coordinator.listen();
        return () => {
            stopListening();
            coordinator.setDestination(undefined);
        };
    }, [coordinator]);
    useEffect(() => {
        if (!destination) {
            return;
        }
        coordinator.refresh(scope);
    }, [coordinator, scope, destination]);

    useEffect(() => {
        if (!destination) {
            return;
        }
        if (!route.searchKey && !route.searchScope) {
            Navigation.setParams({searchScope: route.routeKey}, destination.routeKey, destination.navigatorKey);
        }
        if (!accepted || (route.q === accepted.q && route.rawQuery === accepted.rawQuery)) {
            return;
        }
        const projection = coordinator.project();
        if (!projection || !coordinator.isProjectionCurrent(projection)) {
            return;
        }
        Navigation.setParams(
            {
                q: accepted.q,
                rawQuery: accepted.rawQuery,
                appliedSearchOperation: `${projection.generation}:${projection.operationID}:${JSON.stringify([accepted.q, accepted.rawQuery ?? null])}`,
            },
            projection.target.routeKey,
            projection.target.navigatorKey,
        );
        coordinator.acknowledge(projection);
    }, [coordinator, accepted, destination, route.q, route.rawQuery, route.searchKey, route.searchScope, route.routeKey]);

    async function applySearchQuery(query: AppliedSearchQuery) {
        if (!destination || !coordinator.isDestinationCurrent(destination)) {
            return;
        }
        const projection = await coordinator.apply(query);
        if (!projection || !coordinator.isProjectionCurrent(projection)) {
            return;
        }
        Navigation.setParams(
            {
                q: projection.commit.q,
                rawQuery: projection.commit.rawQuery,
                appliedSearchOperation: `${projection.generation}:${projection.operationID}:${JSON.stringify([projection.commit.q, projection.commit.rawQuery ?? null])}`,
            },
            projection.target.routeKey,
            projection.target.navigatorKey,
        );
        coordinator.acknowledge(projection);
    }

    return {query: accepted ?? route, scope, revision: accepted?.revision, applySearchQuery};
}

export default useAppliedSearch;
export {getAppliedSearchScope};
export type {AppliedSearchRoute, AppliedSearchCoordinator};
