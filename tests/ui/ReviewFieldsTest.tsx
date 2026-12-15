import {render} from '@testing-library/react-native';

import SelectionList from '@components/SelectionList';

import ReviewFields from '@pages/TransactionDuplicate/ReviewFields';

import React from 'react';

// The rows ReviewFields hands to SelectionList are what we assert on, so the list and the surrounding chrome render nothing.
jest.mock('@components/SelectionList', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItem/SingleSelectListItem', () => jest.fn(() => null));
jest.mock('@components/InteractiveStepSubHeader', () => jest.fn(() => null));
jest.mock('@components/Text', () => jest.fn(() => null));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => new Proxy({}, {get: () => ({})})));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));

// useLocalize is mocked to return the key, so this is the text a "None" option carries.
const NONE_TEXT = 'violations.none';

type MerchantOption = {text: string; value: string};

function renderReviewFields(options: MerchantOption[] | undefined, selectedValue?: string) {
    render(
        <ReviewFields<'merchant'>
            stepNames={['1']}
            label="Merchant"
            options={options}
            index={0}
            onSelectRow={jest.fn()}
            selectedValue={selectedValue}
        />,
    );
}

function getRenderedRows() {
    return jest.mocked(SelectionList).mock.lastCall?.[0].data;
}

describe('ReviewFields', () => {
    beforeEach(() => {
        jest.mocked(SelectionList).mockClear();
    });

    it('keeps only the first "None" option when several duplicates have no value', () => {
        // Given two "None" options, which the review pages build when the duplicates' values hold two different
        // empty values ('' and undefined) that both survive deduplication and both map to {text: None, value: ''}
        const options: MerchantOption[] = [
            {text: 'Starbucks', value: 'Starbucks'},
            {text: NONE_TEXT, value: ''},
            {text: 'Costco', value: 'Costco'},
            {text: NONE_TEXT, value: ''},
        ];

        // When the step renders
        renderReviewFields(options);

        // Then only one "None" row is offered, in the place of the first one, and the real values keep their order
        expect(getRenderedRows()?.map((row) => row.text)).toEqual(['Starbucks', NONE_TEXT, 'Costco']);
    });

    it('keeps every option when there is no duplicate "None"', () => {
        // Given options with a single "None" option
        const options: MerchantOption[] = [
            {text: NONE_TEXT, value: ''},
            {text: 'Starbucks', value: 'Starbucks'},
        ];

        // When the step renders
        renderReviewFields(options);

        // Then nothing is dropped
        expect(getRenderedRows()?.map((row) => row.text)).toEqual([NONE_TEXT, 'Starbucks']);
    });

    it('marks the row matching the selected value', () => {
        // Given a selected value among the options, after a duplicate "None"
        const options: MerchantOption[] = [
            {text: NONE_TEXT, value: ''},
            {text: NONE_TEXT, value: ''},
            {text: 'Costco', value: 'Costco'},
        ];

        // When the step renders with that value selected
        renderReviewFields(options, 'Costco');

        // Then that row is the selected one, so dropping the duplicate "None" did not shift the selection
        const rows = getRenderedRows();
        expect(rows?.filter((row) => row.isSelected).map((row) => row.text)).toEqual(['Costco']);
    });

    it('renders no rows when there are no options', () => {
        // Given no options yet, as while the duplicates are still loading
        // When the step renders
        renderReviewFields(undefined);

        // Then the list gets an empty array instead of undefined
        expect(getRenderedRows()).toEqual([]);
    });
});
