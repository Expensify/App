import useLocalize from '@hooks/useLocalize';

/** Selects accepted applied queries before parsing; navigation and local editor drafts are not commit sources. */
import createAppliedSearchCoordinator from '@libs/AppliedSearch/createAppliedSearchCoordinator';
import type {SearchDestination} from '@libs/AppliedSearch/createAppliedSearchCoordinator';
import type {AppliedSearchQuery, AppliedSearchResult} from '@libs/AppliedSearch/types';
import Growl from '@libs/Growl';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';

import {useEffect, useLayoutEffect, useState, useSyncExternalStore} from 'react';

import useSearchSubmission from './useSearchSubmission';

type AppliedSearchRoute = AppliedSearchQuery & {
    routeKey?: string;
    navigatorKey?: string;
    searchScope?: string;
    searchWorkspace?: string;
    appliedSearchOperation?: string;
    activeView?: string;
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
    const viewKey = JSON.stringify([accountID, route.routeKey, route.navigatorKey, route.activeView]);
    const {translate} = useLocalize();
    const {startSubmission, invalidateSubmission} = useSearchSubmission(viewKey);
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
        if (route.appliedSearchOperation?.endsWith(JSON.stringify([route.q, route.rawQuery ?? null]))) {
            return;
        }
        invalidateSubmission();
    }, [routeSignature, route.appliedSearchOperation, route.q, route.rawQuery, invalidateSubmission]);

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

    async function applySearchQuery(query: AppliedSearchQuery, isEditorCurrent: () => boolean = () => true): Promise<AppliedSearchResult> {
        const isSubmissionCurrent = startSubmission();
        const submittedScope = 'searchKey' in query ? getAppliedSearchScope(accountID, {...route, searchKey: query.searchKey}) : scope;
        let expectedRevision = coordinator.getCommit(submittedScope)?.revision;
        let hasProjected = false;
        const isCurrent = () =>
            isSubmissionCurrent() &&
            isEditorCurrent() &&
            coordinator.getCommit(submittedScope)?.revision === expectedRevision &&
            (hasProjected || (!!destination && coordinator.isDestinationCurrent(destination)));
        if (!destination || !coordinator.isDestinationCurrent(destination)) {
            return {status: 'superseded', isCurrent};
        }
        const submittedDestination = {...destination, scope: submittedScope};
        try {
            const projection = await coordinator.apply(query, submittedDestination);
            if (projection) {
                expectedRevision = projection.commit.revision;
            }
            if (!projection || !coordinator.isApplicationCurrent(projection) || !isCurrent()) {
                return {status: 'superseded', isCurrent};
            }
            hasProjected = true;
            if (coordinator.isProjectionCurrent(projection)) {
                Navigation.setParams(
                    {
                        q: projection.commit.q,
                        rawQuery: projection.commit.rawQuery,
                        ...('searchKey' in query && {searchKey: query.searchKey}),
                        appliedSearchOperation: `${projection.generation}:${projection.operationID}:${JSON.stringify([projection.commit.q, projection.commit.rawQuery ?? null])}`,
                    },
                    projection.target.routeKey,
                    projection.target.navigatorKey,
                );
                coordinator.acknowledge(projection);
            }
            return {status: 'applied', isCurrent};
        } catch {
            if (!isCurrent()) {
                return {status: 'superseded', isCurrent};
            }
            Growl.error({bodyText: translate('common.genericErrorMessage'), position: CONST.GROWL.POSITION.BOTTOM_RIGHT});
            return {status: 'failed', isCurrent};
        }
    }

    return {query: accepted ?? route, scope, viewKey, revision: accepted?.revision, applySearchQuery};
}

export default useAppliedSearch;
export {getAppliedSearchScope};
export type {AppliedSearchRoute, AppliedSearchCoordinator};
