import CONST from '@src/CONST';

import {useState} from 'react';

type LiveRowLimit = {
    liveRowLimit: number;

    /** Offset of the last page the server answered. Unlike the snapshot offset, which every search() caller rewrites, it only moves forward. */
    answeredOffset: number;

    /** Shows one more page of live rows without the server, for when it has no pages left. */
    revealNextPage: () => void;
};

type LiveRows = {
    resetKey: number | undefined;
    answeredOffset: number;
    revealedRows: number;
};

/** Row cap for a live (to-do) search. It starts over whenever `resetKey` changes. */
function useLiveRowLimit(offset = 0, hasUnconfirmedPage = false, resetKey?: number): LiveRowLimit {
    // offset is written when the request fires, so a page still running or failed there only confirms the one before it
    const confirmedOffset = Math.max(0, hasUnconfirmedPage ? offset - CONST.SEARCH.RESULTS_PAGE_SIZE : offset);

    const [storedRows, setStoredRows] = useState<LiveRows>({resetKey, answeredOffset: confirmedOffset, revealedRows: confirmedOffset + CONST.SEARCH.RESULTS_PAGE_SIZE});
    let rows = storedRows;
    if (rows.resetKey !== resetKey) {
        rows = {resetKey, answeredOffset: confirmedOffset, revealedRows: confirmedOffset + CONST.SEARCH.RESULTS_PAGE_SIZE};
    }
    // a refresh rewinds offset to 0, but the pages past it already answered and their rows are still in Onyx
    if (rows.answeredOffset < confirmedOffset) {
        rows = {...rows, answeredOffset: confirmedOffset};
    }
    const answeredRows = rows.answeredOffset + CONST.SEARCH.RESULTS_PAGE_SIZE;
    if (rows.revealedRows < answeredRows) {
        rows = {...rows, revealedRows: answeredRows};
    }
    if (rows !== storedRows) {
        setStoredRows(rows);
    }

    const revealNextPage = () => setStoredRows((previousRows) => ({...previousRows, revealedRows: previousRows.revealedRows + CONST.SEARCH.RESULTS_PAGE_SIZE}));

    return {liveRowLimit: rows.revealedRows, answeredOffset: rows.answeredOffset, revealNextPage};
}

export default useLiveRowLimit;
