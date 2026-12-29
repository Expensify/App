/** Keeps an expense row's object while nothing the row shows has changed, so a write to one expense re-renders one row. */
import type {SearchListItem} from '@components/Search/SearchList/ListItem/types';

import {isTransactionListItemType} from '@libs/SearchUIUtils';

import type {PersonalDetails} from '@src/types/onyx';

import {searchRowReportSelector} from '@selectors/Report';
import {deepEqual} from 'fast-equals';
import {useState} from 'react';

/** A save response adds these fields and the next Search response drops them. No row shows them. */
function getShownPerson(person: PersonalDetails | undefined) {
    return person && {...person, phoneNumber: undefined, pronouns: undefined, timezone: undefined, validated: undefined};
}

function isSameTransactionRow(previousRow: SearchListItem, row: SearchListItem): boolean {
    if (!isTransactionListItemType(previousRow) || !isTransactionListItemType(row)) {
        return false;
    }
    const {from: previousFrom, to: previousTo, report: previousReport, ...previousRest} = previousRow;
    const {from, to, report, ...rest} = row;
    return (
        deepEqual(previousRest, rest) &&
        deepEqual(getShownPerson(previousFrom), getShownPerson(from)) &&
        deepEqual(getShownPerson(previousTo), getShownPerson(to)) &&
        deepEqual(searchRowReportSelector(previousReport), searchRowReportSelector(report))
    );
}

function reuseUnchangedRows(previousRows: SearchListItem[], rows: SearchListItem[]): SearchListItem[] {
    const previousRowsByKey = new Map(previousRows.map((row) => [row.keyForList, row]));
    const nextRows = rows.map((row) => {
        const previousRow = previousRowsByKey.get(row.keyForList);
        return previousRow && (previousRow === row || isSameTransactionRow(previousRow, row)) ? previousRow : row;
    });
    const isUnchanged = previousRows.length === nextRows.length && nextRows.every((row, index) => row === previousRows.at(index));
    return isUnchanged ? previousRows : nextRows;
}

function useStableTransactionRows(rows: SearchListItem[]): SearchListItem[] {
    const [latest, setLatest] = useState({rows, stableRows: rows});
    if (latest.rows === rows) {
        return latest.stableRows;
    }
    const stableRows = reuseUnchangedRows(latest.stableRows, rows);
    setLatest({rows, stableRows});
    return stableRows;
}

export default useStableTransactionRows;
