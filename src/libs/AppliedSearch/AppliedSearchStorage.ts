/** Native has a single navigation instance, so applied searches need no cross-tab transport. */
import type {AppliedSearchCommit, AppliedSearchQuery} from './types';

const commits = new Map<string, AppliedSearchCommit>();

async function read(scope: string): Promise<AppliedSearchCommit | undefined> {
    return commits.get(scope);
}

async function write(scope: string, query: AppliedSearchQuery): Promise<AppliedSearchCommit> {
    const commit = {...query, scope, revision: (commits.get(scope)?.revision ?? 0) + 1};
    commits.set(scope, commit);
    return commit;
}

const subscribe: (notify: (scope?: string) => void) => () => void = () => () => {};

async function clear(): Promise<void> {
    for (const [scope, commit] of commits) {
        commits.set(scope, {scope, revision: commit.revision + 1, q: '', isDeleted: true});
    }
}

export default {read, write, subscribe, clear};
