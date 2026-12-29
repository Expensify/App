/** Orders applied queries independently of route acknowledgements and editable panel drafts. */
import Log from '@libs/Log';

import type {AppliedSearchCommit, AppliedSearchQuery} from './types';

import AppliedSearchStorage from './AppliedSearchStorage';

type SearchDestination = {
    accountID: number;
    scope: string;
    routeKey: string;
    navigatorKey: string;
};

type SearchProjection = {
    operationID: number;
    generation: number;
    viewGeneration: number;
    target: SearchDestination;
    source?: SearchDestination;
    commit: AppliedSearchCommit;
};

type AppliedSearchTransport = Pick<typeof AppliedSearchStorage, 'read' | 'write' | 'subscribe' | 'clear'>;

function createAppliedSearchCoordinator(storage: AppliedSearchTransport = AppliedSearchStorage) {
    const listeners = new Set<() => void>();
    const accepted = new Map<string, AppliedSearchCommit>();
    const pendingOperations = new Map<string, number>();
    const latestApplications = new Map<string, number>();
    let destination: SearchDestination | undefined;
    let generation = 0;
    let viewGeneration = 0;
    let operation = 0;

    function notify() {
        for (const listener of listeners) {
            listener();
        }
    }

    function accept(commit: AppliedSearchCommit) {
        if (!destination || !commit.scope.startsWith(`${destination.accountID}:`) || commit.revision <= (accepted.get(commit.scope)?.revision ?? 0)) {
            return;
        }
        accepted.set(commit.scope, commit);
        notify();
    }

    function subscribe(listener: () => void) {
        listeners.add(listener);
        return () => {
            listeners.delete(listener);
        };
    }

    function getCommit(scope: string) {
        const commit = accepted.get(scope);
        return commit?.isDeleted ? undefined : commit;
    }

    async function refresh(scope: string) {
        const capturedGeneration = generation;
        try {
            const commit = await storage.read(scope);
            if (commit && capturedGeneration === generation) {
                accept(commit);
            }
        } catch (error) {
            Log.warn('Unable to restore applied Search query', {error: String(error)});
        }
    }

    function setDestination(next: SearchDestination | undefined) {
        const hasAccountChanged = destination?.accountID !== next?.accountID;
        if (destination?.scope !== next?.scope || destination?.routeKey !== next?.routeKey || destination?.navigatorKey !== next?.navigatorKey || hasAccountChanged) {
            viewGeneration++;
        }
        destination = next;
        if (!hasAccountChanged) {
            return;
        }
        generation++;
        pendingOperations.clear();
        latestApplications.clear();
        accepted.clear();
        notify();
    }

    function isViewCurrent(projection: SearchProjection) {
        const source = projection.source ?? projection.target;
        return (
            projection.generation === generation &&
            projection.viewGeneration === viewGeneration &&
            destination?.accountID === source.accountID &&
            destination.scope === source.scope &&
            destination.routeKey === source.routeKey &&
            destination.navigatorKey === source.navigatorKey &&
            accepted.get(projection.target.scope)?.revision === projection.commit.revision
        );
    }

    function isProjectionCurrent(projection: SearchProjection) {
        return isViewCurrent(projection) && pendingOperations.get(projection.target.scope) === projection.operationID;
    }

    /** Navigation adoption/acknowledgement does not supersede a durable Apply's completion. */
    function isApplicationCurrent(projection: SearchProjection) {
        return isViewCurrent(projection) && latestApplications.get(projection.target.scope) === projection.operationID;
    }

    /** An old navigation completion must not consume the acknowledgement of a newer, even identical, query. */
    function acknowledge(projection: SearchProjection) {
        if (!isProjectionCurrent(projection)) {
            return false;
        }
        pendingOperations.delete(projection.target.scope);
        return true;
    }

    /** Adoption projects an existing commit without allocating another storage revision. */
    function project(): SearchProjection | undefined {
        if (!destination) {
            return undefined;
        }
        const commit = getCommit(destination.scope);
        if (!commit) {
            return undefined;
        }
        const operationID = ++operation;
        pendingOperations.set(destination.scope, operationID);
        return {operationID, generation, viewGeneration, target: {...destination}, commit};
    }

    function isDestinationCurrent(target: SearchDestination) {
        return (
            destination?.accountID === target.accountID && destination.scope === target.scope && destination.routeKey === target.routeKey && destination.navigatorKey === target.navigatorKey
        );
    }

    /** Call at Apply time, before awaiting dismissal. Validate the returned projection again before dispatch. */
    async function apply(query: AppliedSearchQuery, targetOverride?: SearchDestination): Promise<SearchProjection | undefined> {
        const source = destination ? {...destination} : undefined;
        const target = targetOverride ?? source;
        const capturedGeneration = generation;
        const capturedViewGeneration = viewGeneration;
        const operationID = ++operation;
        if (!target || !source || target.accountID !== source.accountID || target.routeKey !== source.routeKey || target.navigatorKey !== source.navigatorKey) {
            return undefined;
        }
        pendingOperations.set(target.scope, operationID);
        latestApplications.set(target.scope, operationID);
        try {
            const commit = await storage.write(target.scope, {...query});
            if (capturedGeneration !== generation) {
                return undefined;
            }
            accept(commit);
            const projection = {operationID, generation: capturedGeneration, viewGeneration: capturedViewGeneration, target, source, commit};
            return isApplicationCurrent(projection) ? projection : undefined;
        } catch (error) {
            if (pendingOperations.get(target.scope) === operationID) {
                pendingOperations.delete(target.scope);
            }
            Log.warn('Unable to synchronize applied Search query', {error: String(error)});
            throw error;
        }
    }

    function listen() {
        return storage.subscribe((scope) => {
            if (!destination) {
                return;
            }
            const scopes = scope ? [scope] : new Set([...accepted.keys(), destination.scope]);
            for (const scopeToRefresh of scopes) {
                if (!scopeToRefresh.startsWith(`${destination.accountID}:`)) {
                    continue;
                }
                refresh(scopeToRefresh);
            }
        });
    }

    async function clear() {
        generation++;
        pendingOperations.clear();
        latestApplications.clear();
        accepted.clear();
        notify();
        await storage.clear();
    }

    return {subscribe, getCommit, refresh, setDestination, apply, project, isDestinationCurrent, isProjectionCurrent, isApplicationCurrent, acknowledge, listen, clear};
}

export default createAppliedSearchCoordinator;
export type {SearchDestination, SearchProjection, AppliedSearchTransport};
