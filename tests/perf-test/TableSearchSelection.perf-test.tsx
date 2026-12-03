import type {RenderResult} from '@testing-library/react-native';
import {fireEvent} from '@testing-library/react-native';

import Table from '@components/Table';
import type {IsItemInSearchCallback, TableColumn} from '@components/Table';
import Text from '@components/Text';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type * as NativeNavigation from '@react-navigation/native';
import type {ListRenderItemInfo} from '@shopify/flash-list';

import {measureFirstChildLayout, measureItemLayout, measureParentSize} from '@shopify/flash-list/dist/recyclerview/utils/measureLayout';
import React, {useState} from 'react';
import {measureRenders} from 'reassure';

type MemberRow = {
    keyForList: string;
    name: string;
};

type MemberColumnKey = 'name';

const ROW_COUNT = 1000;
const SEARCH_LABEL = 'Find member';
const LIST_WIDTH = 400;
const VIEWPORT_HEIGHT = variables.optionRowHeight * 10;

// What the search box holds after each key, as a user types one word into it
const SEARCH_WORD = 'member 9';
const TYPED_WORD = Array.from(SEARCH_WORD, (letter, index) => SEARCH_WORD.slice(0, index + 1));

const MEMBERS: MemberRow[] = Array.from({length: ROW_COUNT}, (_, index) => ({keyForList: `${index}`, name: `Member ${index}`}));
const COLUMNS: Array<TableColumn<MemberColumnKey>> = [{key: 'name', label: 'Name', sortable: false}];

const isMemberInSearch: IsItemInSearchCallback<MemberRow> = (member, searchString) => member.name.toLowerCase().includes(searchString.toLowerCase());

function renderMember({item, index}: ListRenderItemInfo<MemberRow>) {
    return (
        <Table.Row
            rowIndex={index}
            interactive
            accessibilityLabel={item.name}
            sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
        >
            <Text>{item.name}</Text>
        </Table.Row>
    );
}

// Jest has no layout engine, so FlashList reads row and viewport sizes from the measureLayout mock in jest/setupAfterEnv.ts.
beforeEach(() => {
    jest.mocked(measureParentSize).mockImplementation(() => ({x: 0, y: 0, width: LIST_WIDTH, height: VIEWPORT_HEIGHT}));
    jest.mocked(measureFirstChildLayout).mockImplementation(() => ({x: 0, y: 0, width: LIST_WIDTH, height: VIEWPORT_HEIGHT}));
    jest.mocked(measureItemLayout).mockImplementation(() => ({x: 0, y: 0, width: LIST_WIDTH, height: variables.optionRowHeight}));
});

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string) => key),
        numberFormat: jest.fn((number: number) => `${number}`),
        localeCompare: (first: string, second: string) => first.localeCompare(second),
    })),
);

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof NativeNavigation>('@react-navigation/native');
    return {
        ...actualNav,
        useFocusEffect: () => {},
        useIsFocused: () => true,
        createNavigationContainerRef: jest.fn(),
    };
});

jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));

jest.mock('@hooks/useKeyboardState', () => ({
    __esModule: true,
    default: jest.fn(() => ({isKeyboardShown: false, keyboardHeight: 0})),
}));

jest.mock('@hooks/useScreenWrapperTransitionStatus', () => ({
    __esModule: true,
    default: jest.fn(() => ({didScreenTransitionEnd: true})),
}));

jest.mock('@src/components/ConfirmedRoute.tsx');

/** A page that keeps the selected keys in state, as the workspace member and category pages do */
function MembersPage() {
    const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

    return (
        <Table
            data={MEMBERS}
            columns={COLUMNS}
            renderItem={renderMember}
            keyExtractor={(member) => member.keyForList}
            isItemInSearch={isMemberInSearch}
            selectionEnabled
            selectedKeys={selectedKeys}
            onRowSelectionChange={setSelectedKeys}
        >
            <Table.ListHeader>
                <Table.FilterBar label={SEARCH_LABEL} />
            </Table.ListHeader>
            <Table.Body />
        </Table>
    );
}

test('[Table] should type a word in the search box of a 1,000-row table with nothing selected', async () => {
    const scenario = async (screen: RenderResult) => {
        const searchInput = screen.getByPlaceholderText(SEARCH_LABEL);
        for (const text of TYPED_WORD) {
            fireEvent.changeText(searchInput, text);
        }
    };

    await measureRenders(<MembersPage />, {scenario});
});
