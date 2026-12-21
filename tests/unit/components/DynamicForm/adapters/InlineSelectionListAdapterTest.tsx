import {act, render, screen} from '@testing-library/react-native';

import InlineSelectionListAdapter from '@components/DynamicForm/adapters/InlineSelectionListAdapter';
import SelectionList from '@components/SelectionList';

import CONST from '@src/CONST';

import * as NativeNavigation from '@react-navigation/native';
import React from 'react';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useFocusEffect: jest.fn(),
}));
jest.mock('@components/SelectionList', () => jest.fn(() => null));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => new Proxy({}, {get: () => ({})})));

const items = [
    {value: 'RETAIL', label: 'Retail'},
    {value: 'SERVICES', label: 'Services'},
];

describe('InlineSelectionListAdapter', () => {
    const mockedSelectionList = jest.mocked(SelectionList);

    it('adds and removes keys when several options can be picked', () => {
        // Given a multi-select list with Retail picked
        const onInputChange = jest.fn();
        render(
            <InlineSelectionListAdapter
                items={items}
                canSelectMultiple
                value={['RETAIL']}
                onInputChange={onInputChange}
            />,
        );
        const listProps = mockedSelectionList.mock.lastCall?.[0];
        const [retail, services] = listProps?.data ?? [];

        // When the user taps Services, or taps Retail instead
        if (services && retail) {
            listProps?.onSelectRow(services);
            listProps?.onSelectRow(retail);
        }

        // Then tapping Services adds it to the picked keys, and tapping Retail removes it
        expect(onInputChange).toHaveBeenNthCalledWith(1, ['RETAIL', 'SERVICES']);
        expect(onInputChange).toHaveBeenNthCalledWith(2, []);
    });

    it('drops a picked key missing from the list on the next change', () => {
        // Given a multi-select list whose answer still holds an option missing from the list, which has no row the user could deselect
        const onInputChange = jest.fn();
        render(
            <InlineSelectionListAdapter
                items={items}
                canSelectMultiple
                value={['WHOLESALE', 'RETAIL']}
                onInputChange={onInputChange}
            />,
        );
        const services = mockedSelectionList.mock.lastCall?.[0]?.data.find((item) => item.keyForList === 'SERVICES');

        // When the user taps Services
        if (services) {
            mockedSelectionList.mock.lastCall?.[0]?.onSelectRow(services);
        }

        // Then the answer keeps only offered options, so the form can be submitted
        expect(onInputChange).toHaveBeenCalledWith(['RETAIL', 'SERVICES']);
    });

    it('reports the one key picked when a single option can be picked', () => {
        // Given a single-select list
        const onInputChange = jest.fn();
        render(
            <InlineSelectionListAdapter
                items={items}
                onInputChange={onInputChange}
            />,
        );
        const listProps = mockedSelectionList.mock.lastCall?.[0];
        const services = listProps?.data.at(1);

        // When the user taps Services
        if (services) {
            listProps?.onSelectRow(services);
        }

        // Then the answer is that key alone
        expect(onInputChange).toHaveBeenCalledWith('SERVICES');
    });

    it('pins the current answer only when the searchable step opens or regains focus', () => {
        // Given a searchable list whose field already holds Services, the last option, which the keyboard could hide
        const {rerender} = render(
            <InlineSelectionListAdapter
                items={items}
                isSearchable
                value="SERVICES"
            />,
        );

        // When the list opens, and when the answer then changes to Retail while the page stays open
        const keysOnOpen = mockedSelectionList.mock.lastCall?.[0]?.data.map((item) => item.keyForList);
        rerender(
            <InlineSelectionListAdapter
                items={items}
                isSearchable
                value="RETAIL"
            />,
        );
        const keysAfterChange = mockedSelectionList.mock.lastCall?.[0]?.data.map((item) => item.keyForList);

        // Then Services is first on open, and the order stays the same after the change so rows do not move under the user's finger
        expect(keysOnOpen).toEqual(['SERVICES', 'RETAIL']);
        expect(keysAfterChange).toEqual(['SERVICES', 'RETAIL']);

        // When the user advances and then returns to the same mounted step
        act(() => {
            jest.mocked(NativeNavigation.useFocusEffect).mock.lastCall?.[0]();
        });

        // Then the latest answer is visible above the keyboard
        expect(mockedSelectionList.mock.lastCall?.[0]?.data.map((item) => item.keyForList)).toEqual(['RETAIL', 'SERVICES']);
    });

    it('keeps the given order when the list has no search input', () => {
        // Given a list without a search input, so no keyboard opens over it, whose field already holds Services
        render(
            <InlineSelectionListAdapter
                items={items}
                value="SERVICES"
            />,
        );

        // When it renders
        const keys = mockedSelectionList.mock.lastCall?.[0]?.data.map((item) => item.keyForList);

        // Then the options stay in the order the form gave them, since every option is already visible
        expect(keys).toEqual(['RETAIL', 'SERVICES']);
    });

    it('masks the options in session recordings', () => {
        // Given a list whose picked option must stay out of session recordings
        const forwardedFSClass = CONST.FULLSTORY.CLASS.MASK;

        // When it renders
        render(
            <InlineSelectionListAdapter
                items={items}
                forwardedFSClass={forwardedFSClass}
            />,
        );

        // Then the view around the list carries the mask, since SelectionList takes no FullStory class itself
        expect(screen.toJSON()).toMatchObject({props: {fsClass: forwardedFSClass}});
    });
});
