/**
 * Keeps an expense row's object while nothing the row shows has changed, so a write to one expense re-renders one row.
 * A row only holds the fields it is compared on, so no field in it can be out of date.
 */
import type {SearchListItem, TransactionListItemType} from '@components/Search/SearchList/ListItem/types';

import {isTransactionListItemType} from '@libs/SearchUIUtils';

import type {PersonalDetails} from '@src/types/onyx';

import {searchRowReportSelector} from '@selectors/Report';
import {deepEqual} from 'fast-equals';
import {useState} from 'react';

/** A save response adds these fields and the next Search response drops them. No row shows them. */
function getShownPerson(person: PersonalDetails): PersonalDetails {
    return person && {...person, phoneNumber: undefined, pronouns: undefined, timezone: undefined, validated: undefined};
}

function getShownRow(row: TransactionListItemType): TransactionListItemType {
    return {...row, from: getShownPerson(row.from), to: getShownPerson(row.to), report: searchRowReportSelector(row.report)};
}

function reuseUnchangedRows(previousRows: SearchListItem[], rows: SearchListItem[]): SearchListItem[] {
    const previousRowsByKey = new Map(previousRows.map((row) => [row.keyForList, row]));
    const nextRows = rows.map((row) => {
        const shownRow = isTransactionListItemType(row) ? getShownRow(row) : row;
        const previousRow = previousRowsByKey.get(row.keyForList);
        return isTransactionListItemType(row) && previousRow && deepEqual(previousRow, shownRow) ? previousRow : shownRow;
    });
    const hasSameRows = (list: SearchListItem[]) => list.length === nextRows.length && nextRows.every((row, index) => row === list.at(index));
    return [previousRows, rows].find(hasSameRows) ?? nextRows;
}

function useStableTransactionRows(rows: SearchListItem[]): SearchListItem[] {
    const [latest, setLatest] = useState(() => ({rows, stableRows: reuseUnchangedRows([], rows)}));
    if (latest.rows === rows) {
        return latest.stableRows;
    }
    const stableRows = reuseUnchangedRows(latest.stableRows, rows);
    setLatest({rows, stableRows});
    return stableRows;
}

export default useStableTransactionRows;
