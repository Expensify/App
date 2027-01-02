import type * as DeleteMoneyRequestActions from '@libs/actions/IOU/DeleteMoneyRequest';
import type {initMoneyRequest} from '@libs/actions/IOU/MoneyRequest';
import type * as PayMoneyRequestActions from '@libs/actions/IOU/PayMoneyRequest';
import type * as PerDiemActions from '@libs/actions/IOU/PerDiem';
import type {rejectMoneyRequest} from '@libs/actions/IOU/RejectMoneyRequest';
import type * as ReportWorkflowActions from '@libs/actions/IOU/ReportWorkflow';
import type * as SendInvoiceActions from '@libs/actions/IOU/SendInvoice';
import type * as SendMoneyActions from '@libs/actions/IOU/SendMoney';
import type * as SplitActions from '@libs/actions/IOU/Split';
import type * as SplitTransactionUpdateActions from '@libs/actions/IOU/SplitTransactionUpdate';
import type * as TrackExpenseActions from '@libs/actions/IOU/TrackExpense';

import fs from 'fs';
import path from 'path';

/**
 * Architecture guard for issue #84631: navigation belongs in the view layer, not in `src/libs/actions/`.
 * `submitWithDismissFirst` is the view-layer dismiss-first orchestrator; no action file may import it.
 */
const ACTIONS_DIR = path.join(__dirname, '..', '..', 'src', 'libs', 'actions');
const FORBIDDEN_IMPORT = '@libs/Navigation/helpers/submitWithDismissFirst';

/**
 * The layer that navigates is the one that knows a transition is coming, so an action may receive a barrier
 * through a parameter but never build or arm one. Both shapes have to be matched: a named import, and a call
 * through the namespace import that `Split.ts` already uses. A bare identifier match would instead flag
 * `resolveWriteBarrier`, which names `armTransitionBarrier` in a doc comment.
 */
const BARRIER_FACTORY = 'createTransitionBarrier|armTransitionBarrier';
const FORBIDDEN_BARRIER_IMPORT = new RegExp(String.raw`import\s+(?:type\s+)?\{[^}]*\b(?:${BARRIER_FACTORY})\b|\.\s*(?:${BARRIER_FACTORY})\s*\(`);

/**
 * Many methods that change the route have names that don't say so, such as `closeRHPFlow` and `resetToHome`. So any use of
 * `Navigation` or `navigationRef` counts as a route change, except the ones listed here. `setNavigationActionToMicrotaskQueue`
 * only delays the data write that `TrackExpense` passes to it, and `getRootState` only reads the open route.
 */
const ALLOWED_NAVIGATION_MEMBERS = new Set(['Navigation.setNavigationActionToMicrotaskQueue', 'navigationRef.getRootState']);
const NAVIGATION_MEMBER = /\b(Navigation|navigationRef)(?:\s*\??\.current!?)?\s*\??\.(\w+)/g;

/**
 * Matching on a leading navigation verb covers the helpers that wrap a route change, such as
 * `dismissModalAndOpenReportInInboxTab`, `navigateAfterExpenseCreate` and `popReportsSplitNavigatorToReport`,
 * without naming each one as it is added.
 */
const NAVIGATION_HELPER_CALL = /\b((?:navigate|dismiss|goBack|pop|reveal)[A-Za-z]*)\(/g;

/**
 * A module under `@libs/Navigation` changes routes unless proven otherwise, so this is the full set a migrated
 * file may import. What a file may use from `Navigation` is limited by ALLOWED_NAVIGATION_MEMBERS.
 * `TransitionTracker` waits for a transition to end, and `isSearchTopmostFullScreenRoute` only reads the open route.
 */
const ALLOWED_NAVIGATION_IMPORTS = new Set(['@libs/Navigation/Navigation', '@libs/Navigation/TransitionTracker', '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute']);
const NAVIGATION_IMPORT = /from ['"]((?:@libs\/Navigation|@navigation)\/[^'"]+)['"]/g;

/**
 * Issue #84631: an action writes data and returns nothing, so a caller is never made to wait on an effect to learn
 * what to do next. Assignability cannot express that rule, because TypeScript deliberately lets `(p) => {id: string}`
 * satisfy `(p) => void`, so these checks read ReturnType instead. `Awaited` keeps async actions passing. The imports
 * are type-only, so no action module is loaded at runtime, and these checks fail under `npm run typecheck`, not Jest.
 * An action that becomes void fails here until its entry is deleted from PAYLOAD_RETURNING_ACTIONS.
 */
type HasPayload<F extends (...args: never[]) => unknown> = Awaited<ReturnType<F>> extends void | undefined ? {actionNowReturnsNothing: true; deleteItsEntryFromThisList: true} : true;

/**
 * Exhaustive per-module check of what the action files return. It declares the complete set of exports that return
 * anything, so a newly added action is covered without anybody remembering to list it: a new returning export fails
 * with its own name, and a declared name that becomes void fails too. Modules not listed here are not checked yet and
 * join in the later PRs in issue #84631. Adding a module here also adds its file to the navigation scans below, unless
 * it is in STILL_NAVIGATING_MODULES.
 */
type ReturningExports<M> = {
    [K in keyof M]-?: M[K] extends (...args: never[]) => unknown ? (Awaited<ReturnType<M[K]>> extends void | undefined ? never : K) : never;
}[keyof M];

type Exhaustive<Actual, Declared> = [Actual] extends [Declared]
    ? [Declared] extends [Actual]
        ? true
        : {declaredButNoLongerReturning: Exclude<Declared, Actual>}
    : {returnsButIsNotDeclared: Exclude<Actual, Declared>};

const RETURNING_EXPORTS_BY_MODULE = {
    Split: true satisfies Exhaustive<ReturningExports<typeof SplitActions>, 'createSplitsAndOnyxData' | 'planDistanceRequest' | 'resolveOptimisticSplitChatReportID'>,
    SplitTransactionUpdate: true satisfies Exhaustive<
        ReturningExports<typeof SplitTransactionUpdateActions>,
        'getExpenseReportIDsEmptiedBySplitUpdate' | 'hasEditableSplitExpenseLeft' | 'willSplitUpdateEmptyExpenseReport'
    >,
    SendInvoice: true satisfies Exhaustive<ReturningExports<typeof SendInvoiceActions>, 'getReceiverType' | 'getSendInvoiceInformation'>,
    SendMoney: true satisfies Exhaustive<ReturningExports<typeof SendMoneyActions>, never>,
    PerDiem: true satisfies Exhaustive<
        ReturningExports<typeof PerDiemActions>,
        'computePerDiemExpenseAmount' | 'getPerDiemExpenseInformation' | 'getPerDiemExpensePolicyID' | 'hasCompletePerDiemCustomUnit' | 'isValidPerDiemExpenseAmount' | 'planPerDiemExpense'
    >,
    TrackExpense: true satisfies Exhaustive<
        ReturningExports<typeof TrackExpenseActions>,
        'getDeleteTrackExpenseInformation' | 'getNavigationUrlAfterTrackExpenseDelete' | 'getTrackExpenseInformation' | 'hasManualDistanceOverride' | 'planRequestMoney' | 'planTrackExpense'
    >,
    DeleteMoneyRequest: true satisfies Exhaustive<
        ReturningExports<typeof DeleteMoneyRequestActions>,
        'getCleanUpTransactionThreadReportOnyxData' | 'getNavigationUrlOnMoneyRequestDelete' | 'navigateAwayFromDeletedLastExpenseReport'
    >,
    PayMoneyRequest: true satisfies Exhaustive<ReturningExports<typeof PayMoneyRequestActions>, 'getBankAccountToSetUpBeforePaying' | 'payViaABA'>,
    ReportWorkflow: true satisfies Exhaustive<ReturningExports<typeof ReportWorkflowActions>, 'getReportOriginalCreationTimestamp'>,
};

/** Modules whose return values are checked above but which still change routes, so the navigation scans skip them. */
const STILL_NAVIGATING_MODULES = ['DeleteMoneyRequest', 'PayMoneyRequest', 'ReportWorkflow'] satisfies Array<keyof typeof RETURNING_EXPORTS_BY_MODULE>;

/**
 * Action files whose navigation already moved to the view layer, pinned so they cannot drift back before the ESLint ban lands.
 * Search.ts is added by hand because its return values are not checked yet.
 */
const MIGRATED_ACTION_FILES = [
    ...Object.keys(RETURNING_EXPORTS_BY_MODULE)
        .filter((module) => !STILL_NAVIGATING_MODULES.some((navigatingModule) => navigatingModule === module))
        .map((module) => `IOU/${module}.ts`),
    'Search.ts',
];

/**
 * Write-performing actions under `actions/IOU` that still hand a payload back. The list is kept by hand, so it covers only the actions named here. Each entry fails once its action returns
 * nothing, and the fix is to delete the entry. initMoneyRequest returns the draft transaction it created, and rejectMoneyRequest returns the route to open next.
 */
const PAYLOAD_RETURNING_ACTIONS = {
    rejectMoneyRequest: true satisfies HasPayload<typeof rejectMoneyRequest>,
    initMoneyRequest: true satisfies HasPayload<typeof initMoneyRequest>,
};

function collectSourceFiles(dir: string): string[] {
    return fs.readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            return collectSourceFiles(fullPath);
        }
        return entry.name.endsWith('.ts') || entry.name.endsWith('.tsx') ? [fullPath] : [];
    });
}

function readActionFile(file: string): string {
    return fs.readFileSync(path.join(ACTIONS_DIR, file), 'utf8');
}

function findRouteChanges(source: string): string[] {
    const members = Array.from(source.matchAll(NAVIGATION_MEMBER), ([, owner, member]) => `${owner}.${member}`).filter((member) => !ALLOWED_NAVIGATION_MEMBERS.has(member));
    const helpers = Array.from(source.matchAll(NAVIGATION_HELPER_CALL), ([, helper]) => helper ?? '');
    return [...members, ...helpers];
}

describe('action-layer navigation guard (#84631)', () => {
    it('no file under src/libs/actions imports the view-layer submitWithDismissFirst orchestrator', () => {
        const offenders = collectSourceFiles(ACTIONS_DIR)
            .filter((file) => fs.readFileSync(file, 'utf8').includes(FORBIDDEN_IMPORT))
            .map((file) => path.relative(ACTIONS_DIR, file));

        expect(offenders).toEqual([]);
    });

    it('no file under src/libs/actions builds or arms a navigation transition barrier, by import or through the API namespace', () => {
        // Given every action file, since receiving a barrier is fine anywhere but creating one is a view-layer decision
        const actionFiles = collectSourceFiles(ACTIONS_DIR);

        // When each is scanned for an import of either barrier factory
        const offenders = actionFiles.filter((file) => FORBIDDEN_BARRIER_IMPORT.test(fs.readFileSync(file, 'utf8'))).map((file) => path.relative(ACTIONS_DIR, file));

        // Then none of them builds its own barrier, whichever import shape it uses
        expect(offenders).toEqual([]);
    });

    it.each([
        'Navigation.navigate(route)',
        'Navigation.closeRHPFlow()',
        'Navigation.resetToHome()',
        'Navigation\n    .removeScreenByKey(key)',
        'onDone(Navigation.dismissModal)',
        'navigationRef.resetRoot(state)',
        'navigationRef.current?.dispatch(action)',
        'navigationRef?.current!.reset(state)',
        'dismissModalAndOpenReportInInboxTab(reportID)',
    ])('the scan reports %j as a route change', (source) => {
        // Given one line that changes the route, since a scan that misses a shape would let an action file navigate again unnoticed
        // When it is scanned
        const routeChanges = findRouteChanges(source);

        // Then it is reported
        expect(routeChanges).not.toEqual([]);
    });

    it('action files that already moved their navigation make no route-changing call', () => {
        // Given every listed file still exists, so renaming or splitting one fails here instead of as an unreadable-file error
        expect(MIGRATED_ACTION_FILES.filter((file) => !fs.existsSync(path.join(ACTIONS_DIR, file)))).toEqual([]);

        // When each is scanned for a route change, whether on the Navigation module, on navigationRef, or through a helper that wraps either
        const offenders = MIGRATED_ACTION_FILES.flatMap((file) => findRouteChanges(readActionFile(file)).map((routeChange) => `${file} uses ${routeChange}`));

        // Then none of them navigates, dismisses or pops a screen
        expect(offenders).toEqual([]);
    });

    it('modules listed as still navigating do change a route', () => {
        // Given the modules the navigation scans skip
        const files = STILL_NAVIGATING_MODULES.map((module) => `IOU/${module}.ts`);

        // When each is scanned for a route change
        const alreadyMoved = files.filter((file) => findRouteChanges(readActionFile(file)).length === 0);

        // Then all of them have one, so a module whose navigation has moved can't stay on the list and escape the scans
        expect(alreadyMoved).toEqual([]);
    });

    it('action files that already moved their navigation import no route-changing helper', () => {
        // Given the same files, since a helper can be imported under any local name and the call scan above would then miss it
        expect(MIGRATED_ACTION_FILES.filter((file) => !fs.existsSync(path.join(ACTIONS_DIR, file)))).toEqual([]);

        // When every @libs/Navigation import in them is collected
        const navigationImports = MIGRATED_ACTION_FILES.flatMap((file) => Array.from(readActionFile(file).matchAll(NAVIGATION_IMPORT)).map((match) => ({file, module: match[1] ?? ''})));

        // Then the only ones left are the modules that change no route by themselves
        const offenders = navigationImports.filter(({module}) => !ALLOWED_NAVIGATION_IMPORTS.has(module)).map(({file, module}) => `${file} imports ${module}`);
        expect(offenders).toEqual([]);
    });
});

export default PAYLOAD_RETURNING_ACTIONS;
