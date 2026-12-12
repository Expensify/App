/**
 * Keeps the report navigation's paging state for one Search report screen. `SearchMoneyRequestReportPage` keys the report
 * view by report ID, and `RHPReportScreen` (the `SEARCH_REPORT` route) keys the whole report screen the same way, so every
 * Next or Previous press remounts the navigation. Both put the provider above that key, so the reports paged through and
 * the paging cursors survive the remount instead of starting over on each report.
 */
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React, {createContext, useContext, useState} from 'react';

type MoneyRequestReportNavigationSession = {
    /** Hash of the search the state belongs to. A session saved for another search is ignored. */
    queryHash: number;

    /** The reports the arrows paged through, saved on each press so the remounted navigation still holds the report it opened */
    reports: Array<string | undefined>;

    /** Whether the search had no more results when `reports` was loaded. After a first page refetch the snapshot reports more results again, so only this tells that the last of them was the last result. */
    didReportsEndResults: boolean;

    /** Offset of the last page a to-do search answered. It only moves forward, because a refresh rewinds the snapshot offset while the loaded rows stay in Onyx. */
    answeredLiveOffset: number;

    /** Offset of the last page the snapshot confirmed. It follows only searches that answered, so a failed first page refetch doesn't move it back. */
    settledSnapshotOffset: number;
};

type SaveMoneyRequestReportNavigationSession = (session: MoneyRequestReportNavigationSession) => void;

const MoneyRequestReportNavigationSessionStateContext = createContext<MoneyRequestReportNavigationSession | undefined>(undefined);

const MoneyRequestReportNavigationSessionActionsContext = createContext<SaveMoneyRequestReportNavigationSession>(() => {});

function MoneyRequestReportNavigationSessionProvider({children}: ChildrenProps) {
    const [session, saveSession] = useState<MoneyRequestReportNavigationSession>();

    return (
        <MoneyRequestReportNavigationSessionActionsContext.Provider value={saveSession}>
            <MoneyRequestReportNavigationSessionStateContext.Provider value={session}>{children}</MoneyRequestReportNavigationSessionStateContext.Provider>
        </MoneyRequestReportNavigationSessionActionsContext.Provider>
    );
}

function useMoneyRequestReportNavigationSession(queryHash: number | undefined): MoneyRequestReportNavigationSession | undefined {
    const session = useContext(MoneyRequestReportNavigationSessionStateContext);

    return session?.queryHash === queryHash ? session : undefined;
}

function useSaveMoneyRequestReportNavigationSession(): SaveMoneyRequestReportNavigationSession {
    return useContext(MoneyRequestReportNavigationSessionActionsContext);
}

export {MoneyRequestReportNavigationSessionProvider, useMoneyRequestReportNavigationSession, useSaveMoneyRequestReportNavigationSession};
