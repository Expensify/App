import {renderHook} from '@testing-library/react-native';

import useStableTransactionRows from '@components/Search/hooks/useStableTransactionRows';
import type {SearchListItem, TransactionListItemType} from '@components/Search/SearchList/ListItem/types';

import CONST from '@src/CONST';
import type {PersonalDetails, Report} from '@src/types/onyx';

import createMock from '../../utils/createMock';

/** Builds a row with new objects on every call, as each Search write does. */
function buildRow(transactionID: string, overrides: Partial<TransactionListItemType> = {}): SearchListItem {
    return createMock<TransactionListItemType>({
        transactionID,
        keyForList: transactionID,
        merchant: 'Merchant',
        from: createMock<PersonalDetails>({accountID: 1, displayName: 'Submitter'}),
        to: createMock<PersonalDetails>({accountID: 2, displayName: 'Approver'}),
        report: createMock<Report>({reportID: 'report1', total: 100}),
        ...overrides,
    });
}

function renderRows(initialRows: SearchListItem[]) {
    return renderHook(({rows}: {rows: SearchListItem[]}) => useStableTransactionRows(rows), {initialProps: {rows: initialRows}});
}

describe('useStableTransactionRows', () => {
    it('only replaces the row whose expense changed', () => {
        // Given two expenses in the table
        const {result, rerender} = renderRows([buildRow('1'), buildRow('2')]);
        const [firstRow] = result.current;

        // When one of them gets a new merchant and every row is built again
        const changedRow = buildRow('2', {merchant: 'New merchant'});
        rerender({rows: [buildRow('1'), changedRow]});

        // Then the other row keeps its object, so it does not re-render
        expect(result.current.at(0)).toBe(firstRow);
        expect(result.current.at(1)).toEqual(changedRow);
    });

    it('keeps the list when only fields no row shows have changed', () => {
        // Given an expense in the table
        const {result, rerender} = renderRows([buildRow('1')]);
        const rows = result.current;

        // When a save adds more details about the submitter and rewrites the report's next step
        rerender({
            rows: [
                buildRow('1', {
                    from: createMock<PersonalDetails>({accountID: 1, displayName: 'Submitter', phoneNumber: '+15005550006', validated: true}),
                    report: createMock<Report>({
                        reportID: 'report1',
                        total: 100,
                        nextStep: {messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT, icon: CONST.NEXT_STEP.ICONS.HOURGLASS},
                    }),
                }),
            ],
        });

        // Then the list keeps its reference, so the table does not re-render at all
        expect(result.current).toBe(rows);
    });

    it.each([
        ['the submitter name', {from: createMock<PersonalDetails>({accountID: 1, displayName: 'New name'})}],
        ['the report total', {report: createMock<Report>({reportID: 'report1', total: 200})}],
    ])('replaces the row when %s changes', (_, overrides) => {
        // Given an expense in the table
        const {result, rerender} = renderRows([buildRow('1')]);

        // When something the row shows changes
        const changedRow = buildRow('1', overrides);
        rerender({rows: [changedRow]});

        // Then the row is the new one
        expect(result.current.at(0)).toEqual(changedRow);
    });

    it('leaves the next step out of a row, except for a rejected report', () => {
        // Given an expense whose report waits to be submitted, and one whose report was rejected
        const nextStep = {messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT, icon: CONST.NEXT_STEP.ICONS.HOURGLASS};
        const rejectedNextStep = {...nextStep, messageKey: CONST.NEXT_STEP.MESSAGE_KEY.REJECTED_REPORT};

        // When the table shows them
        const {result} = renderRows([
            buildRow('1', {report: createMock<Report>({reportID: 'report1', nextStep})}),
            buildRow('2', {report: createMock<Report>({reportID: 'report2', nextStep: rejectedNextStep})}),
        ]);

        // Then only the rejected one keeps it, since a row isn't replaced for any other next step and would hold an old one
        expect(result.current.at(0)).toHaveProperty('report', {reportID: 'report1'});
        expect(result.current.at(1)).toHaveProperty('report', {reportID: 'report2', nextStep: rejectedNextStep});
    });

    it('follows a new order and removed rows', () => {
        // Given three expenses in the table
        const {result, rerender} = renderRows([buildRow('1'), buildRow('2'), buildRow('3')]);
        const [firstRow, , thirdRow] = result.current;

        // When one is deleted and the other two swap places
        rerender({rows: [buildRow('3'), buildRow('1')]});

        // Then the list has the new order with the same row objects
        expect(result.current).toHaveLength(2);
        expect(result.current.at(0)).toBe(thirdRow);
        expect(result.current.at(1)).toBe(firstRow);
    });
});
