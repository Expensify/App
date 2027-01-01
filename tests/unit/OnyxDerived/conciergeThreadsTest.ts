import conciergeThreadsConfig from '@libs/actions/OnyxDerived/configs/conciergeThreads';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Session} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

const ME = 1;
const CONCIERGE_REPORT_ID = '100';
const OTHER_REPORT_ID = '200';
const THREAD_ID = '10';
const TASK_ID = '12';
const OTHER_THREAD_ID = '20';
const NESTED_THREAD_ID = '30';

const session: Session = {accountID: ME};

function thread(reportID: string, overrides: Partial<Report> = {}): Report {
    return {
        reportID,
        parentReportID: CONCIERGE_REPORT_ID,
        type: CONST.REPORT.TYPE.CHAT,
        lastVisibleActionCreated: '2026-12-07 10:00:00.000',
        participants: {[ME]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}},
        ...overrides,
    };
}

function collection(...reports: Report[]): OnyxCollection<Report> {
    return Object.fromEntries(reports.map((report) => [`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report]));
}

function delta(...reports: Array<[string, Report | undefined]>) {
    return {
        [ONYXKEYS.COLLECTION.REPORT]: Object.fromEntries(reports.map(([reportID, report]) => [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report])),
    };
}

function threads(lastActivities: Record<string, string>, conciergeReportID = CONCIERGE_REPORT_ID) {
    return {lastActivities, conciergeReportID, accountID: ME};
}

describe('conciergeThreads', () => {
    it('lists the Concierge threads the user has not left, without support tickets, on a full compute', () => {
        // Given a Concierge thread, a thread the user left, a task the user has not opened yet, a support ticket and a thread of another chat
        const listed = thread(THREAD_ID, {lastVisibleActionCreated: '2026-12-07 10:00:00.000'});
        const left = thread('11', {participants: {[ME]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN}}});
        const task = thread(TASK_ID, {type: CONST.REPORT.TYPE.TASK, lastVisibleActionCreated: '2026-12-07 11:00:00.000', participants: {}});
        const supportTicket = thread('13', {type: CONST.REPORT.TYPE.SUPPORT_TICKET});
        const otherThread = thread('14', {parentReportID: OTHER_REPORT_ID});

        // When the value is computed from scratch
        const value = conciergeThreadsConfig.compute([collection(listed, left, task, supportTicket, otherThread), CONCIERGE_REPORT_ID, session], {});

        // Then only the threads the Concierge page shows are listed, because left threads, support tickets and other chats belong elsewhere
        expect(value).toEqual(threads({[THREAD_ID]: '2026-12-07 10:00:00.000', [TASK_ID]: '2026-12-07 11:00:00.000'}));
    });

    it('updates only the changed threads', () => {
        // Given a computed list with one thread
        const initial = collection(thread(THREAD_ID, {lastVisibleActionCreated: '2026-12-07 10:00:00.000'}));
        const currentValue = conciergeThreadsConfig.compute([initial, CONCIERGE_REPORT_ID, session], {});

        // When a new thread arrives and the first one gets a reply
        const replied = thread(THREAD_ID, {lastVisibleActionCreated: '2026-12-07 12:00:00.000'});
        const created = thread(OTHER_THREAD_ID, {lastVisibleActionCreated: '2026-12-07 11:00:00.000'});
        const next = conciergeThreadsConfig.compute([collection(replied, created), CONCIERGE_REPORT_ID, session], {
            currentValue,
            sourceValues: delta([THREAD_ID, replied], [OTHER_THREAD_ID, created]),
        });

        // Then both threads are listed with their latest activity, so the list stays in order without walking every report
        expect(next).toEqual(threads({[THREAD_ID]: '2026-12-07 12:00:00.000', [OTHER_THREAD_ID]: '2026-12-07 11:00:00.000'}));
    });

    it('drops a thread when it is deleted or the user leaves it', () => {
        // Given a computed list with two threads
        const initial = collection(thread(THREAD_ID), thread(OTHER_THREAD_ID));
        const currentValue = conciergeThreadsConfig.compute([initial, CONCIERGE_REPORT_ID, session], {});

        // When one thread is deleted and the user leaves the other
        const left = thread(OTHER_THREAD_ID, {participants: {[ME]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN}}});
        const next = conciergeThreadsConfig.compute([collection(left), CONCIERGE_REPORT_ID, session], {
            currentValue,
            sourceValues: delta([THREAD_ID, undefined], [OTHER_THREAD_ID, left]),
        });

        // Then neither thread is listed, because the Concierge page only shows threads the user is still in
        expect(next).toEqual(threads({}));
    });

    it('lists a thread nested under a Concierge thread, even when its parent arrives later', () => {
        // Given a thread whose parent is a Concierge thread that is not on the device yet
        const nested = thread(NESTED_THREAD_ID, {parentReportID: THREAD_ID, lastVisibleActionCreated: '2026-12-07 11:00:00.000'});
        const currentValue = conciergeThreadsConfig.compute([collection(nested), CONCIERGE_REPORT_ID, session], {});
        expect(currentValue).toEqual(threads({}));

        // When the parent thread arrives
        const parent = thread(THREAD_ID);
        const next = conciergeThreadsConfig.compute([collection(nested, parent), CONCIERGE_REPORT_ID, session], {currentValue, sourceValues: delta([THREAD_ID, parent])});

        // Then both are listed, because the Inbox hides nested Concierge threads and the user has no other way to find them
        expect(next).toEqual(threads({[THREAD_ID]: '2026-12-07 10:00:00.000', [NESTED_THREAD_ID]: '2026-12-07 11:00:00.000'}));
    });

    it('drops a nested thread when the thread above it goes away', () => {
        // Given a Concierge thread and a thread nested under it, both listed
        const nested = thread(NESTED_THREAD_ID, {parentReportID: THREAD_ID});
        const currentValue = conciergeThreadsConfig.compute([collection(thread(THREAD_ID), nested), CONCIERGE_REPORT_ID, session], {});

        // When the thread above it is removed
        const next = conciergeThreadsConfig.compute([collection(nested), CONCIERGE_REPORT_ID, session], {currentValue, sourceValues: delta([THREAD_ID, undefined])});

        // Then neither is listed, because the nested thread can't be traced to the Concierge chat
        expect(next).toEqual(threads({}));
    });

    it('keeps the same value when a change does not touch a listed thread', () => {
        // Given a computed list with one thread
        const reports = collection(thread(THREAD_ID));
        const currentValue = conciergeThreadsConfig.compute([reports, CONCIERGE_REPORT_ID, session], {});

        // When a report outside the Concierge chat changes
        const otherReport = thread('30', {parentReportID: OTHER_REPORT_ID});
        const next = conciergeThreadsConfig.compute([{...reports, ...collection(otherReport)}, CONCIERGE_REPORT_ID, session], {
            currentValue,
            sourceValues: delta(['30', otherReport]),
        });

        // Then the value keeps its reference, so the Concierge hooks don't re-render
        expect(next).toBe(currentValue);
    });

    it('rebuilds when the Concierge chat changes', () => {
        // Given a list built for one Concierge chat
        const reports = collection(thread(THREAD_ID), thread(OTHER_THREAD_ID, {parentReportID: OTHER_REPORT_ID, lastVisibleActionCreated: '2026-12-07 09:00:00.000'}));
        const currentValue = conciergeThreadsConfig.compute([reports, CONCIERGE_REPORT_ID, session], {});

        // When the Concierge chat becomes another report
        const next = conciergeThreadsConfig.compute([reports, OTHER_REPORT_ID, session], {currentValue, sourceValues: {}, triggeredKeys: new Set([ONYXKEYS.CONCIERGE_REPORT_ID])});

        // Then the list holds the threads of the new chat only
        expect(next).toEqual(threads({[OTHER_THREAD_ID]: '2026-12-07 09:00:00.000'}, OTHER_REPORT_ID));
    });

    it('builds nothing until the Concierge chat and the current account ID are known', () => {
        // Given a Concierge thread
        const reports = collection(thread(THREAD_ID));

        // When the Concierge chat or the account ID is missing
        const withoutConciergeReport = conciergeThreadsConfig.compute([reports, undefined, session], {});
        const withoutAccountID = conciergeThreadsConfig.compute([reports, CONCIERGE_REPORT_ID, {}], {});

        // Then nothing is listed, because whether the user left a thread can't be told yet
        expect(withoutConciergeReport).toEqual({lastActivities: {}});
        expect(withoutAccountID).toEqual({lastActivities: {}});
    });
});
