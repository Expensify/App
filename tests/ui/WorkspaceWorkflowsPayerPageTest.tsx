import {act, render} from '@testing-library/react-native';

import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';

import {useAllPersonalDetails} from '@hooks/usePersonalDetails';

// eslint-disable-next-line no-restricted-imports -- type-only wildcard import used solely to type jest.requireActual below; isPaidGroupPolicy is not referenced
import type * as PolicyUtilsModule from '@libs/PolicyUtils';

import WorkspaceWorkflowsPayerPage from '@pages/workspace/workflows/WorkspaceWorkflowsPayerPage';

import type {PersonalDetailsList, Policy} from '@src/types/onyx';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';

// Capture the latest focus-effect callback so a test can simulate the page regaining focus (e.g. returning after toggling a setting).
const mockFocus: {callback?: () => void} = {};
jest.mock('@react-navigation/native', () => {
    const actualNavigation: typeof ReactNavigation = jest.requireActual('@react-navigation/native');
    return {
        ...actualNavigation,
        useFocusEffect: jest.fn((callback: () => void) => {
            mockFocus.callback = callback;
        }),
    };
});

// The HOC injects policy from Onyx; the test injects it directly instead.
jest.mock('@pages/workspace/withPolicyAndFullscreenLoading', () => (component: unknown) => component);
jest.mock(
    '@pages/workspace/AccessOrNotFoundWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/BlockingViews/FullPageNotFoundView',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@pages/workspace/workflows/WorkspaceWorkflowsPayerSuccessPage', () => jest.fn(() => null));
jest.mock('@components/SelectionList/SelectionListWithSections', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItem/UserListItem', () => jest.fn(() => null));

jest.mock('@hooks/useOnyx', () => jest.fn(() => [undefined]));
jest.mock('@hooks/usePersonalDetails', () => ({useAllPersonalDetails: jest.fn()}));
jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));
jest.mock('@hooks/useConfirmModal', () => jest.fn(() => ({showConfirmModal: jest.fn(), closeModal: jest.fn()})));
jest.mock('@hooks/usePressLoading', () => jest.fn(() => ({isLoading: false, startWithLoading: jest.fn()})));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => jest.fn(() => ({accountID: 1, login: 'owner@test.com'})));
jest.mock('@hooks/usePersonalDetailByLogin', () => ({
    __esModule: true,
    default: jest.fn(() => 'Display Name'),
    // employeePersonalDetails is only forwarded to the mocked getMemberAccountIDsForWorkspace, so the value is irrelevant.
    usePersonalDetailsByLogins: jest.fn(() => ({})),
}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: jest.fn(() => ({FallbackAvatar: 'FallbackAvatar'}))}));
jest.mock('@libs/BankAccountUtils', () => ({isBankAccountPartiallySetup: jest.fn(() => false)}));
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => key,
        formatPhoneNumber: (value: string) => value,
    })),
);
jest.mock('@libs/PolicyUtils', () => {
    const actual = jest.requireActual<typeof PolicyUtilsModule>('@libs/PolicyUtils');
    return {
        ...actual,
        canMemberWrite: jest.fn(() => true),
        isExpensifyTeam: jest.fn(() => false),
        isPendingDeletePolicy: jest.fn(() => false),
        goBackFromInvalidPolicy: jest.fn(),
        getMemberAccountIDsForWorkspace: jest.fn(() =>
            Object.fromEntries([
                ['payer@test.com', 2],
                ['admin@test.com', 3],
            ]),
        ),
    };
});

type MockMember = {keyForList: string; accountID: number; isSelected?: boolean};
type MockSection = {data: MockMember[]};

type MockSectionsListProps = {
    sections: MockSection[];
    onSelectRow: (item: MockMember) => void;
    shouldUpdateFocusedIndex?: boolean;
    initiallyFocusedItemKey?: string;
    textInputOptions?: {onChangeText?: (text: string) => void};
};

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only the login field of each entry is read in this page
const PERSONAL_DETAILS = Object.fromEntries([
    // Display names share the "Test" prefix so a single search term matches both members.
    [2, {accountID: 2, login: 'payer@test.com', displayName: 'Test Payer'}],
    [3, {accountID: 3, login: 'admin@test.com', displayName: 'Test Admin'}],
]) as unknown as PersonalDetailsList;

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only a handful of policy fields are read in this page
const POLICY = {
    id: 'policy1',
    owner: 'owner@test.com',
    ownerAccountID: 1,
    reimbursementChoice: 'reimburseManual',
    achAccount: {reimburser: 'payer@test.com', bankAccountID: 55, state: 'OPEN'},
    employeeList: Object.fromEntries([
        ['payer@test.com', {role: 'admin'}],
        ['admin@test.com', {role: 'admin'}],
    ]),
} as unknown as Policy;

type PageProps = {policy: Policy; isLoadingReportData: boolean; route: {params: {policyID: string}}};

// The identity-mocked HOC renders the inner component, so re-type the export to the props it actually accepts.
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- re-typing the identity-mocked HOC export to its inner component props
const Page = WorkspaceWorkflowsPayerPage as unknown as React.ComponentType<PageProps>;

function pageElement(policy = POLICY) {
    return (
        <Page
            policy={policy}
            isLoadingReportData={false}
            route={{params: {policyID: 'policy1'}}}
        />
    );
}

describe('WorkspaceWorkflowsPayerPage', () => {
    const mockedList = jest.mocked(SelectionListWithSections);
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- narrows the props captured from the mocked list in this test
    const getListProps = () => mockedList.mock.lastCall?.[0] as MockSectionsListProps | undefined;

    beforeEach(() => {
        mockedList.mockClear();
        jest.mocked(useAllPersonalDetails).mockReturnValue([PERSONAL_DETAILS, {status: 'loaded'}]);
    });

    it('pins the initially selected payer to the top section on open', () => {
        render(pageElement());

        const props = getListProps();
        // First (untitled) section holds the frozen initial payer.
        expect(props?.sections.at(0)?.data.at(0)?.keyForList).toBe('2');
        expect(props?.sections.at(0)?.data.at(0)?.isSelected).toBe(true);
        expect(props?.initiallyFocusedItemKey).toBe('2');
        expect(props?.shouldUpdateFocusedIndex).toBe(true);
    });

    it('keeps the initial payer pinned in the top section while the live selection changes', () => {
        render(pageElement());

        // Simulate the user picking a different admin. The frozen section placement must not jump.
        act(() => {
            getListProps()?.onSelectRow({keyForList: '3', accountID: 3});
        });

        const props = getListProps();
        // The initial payer is still alone at the top section...
        expect(props?.sections.at(0)?.data.at(0)?.keyForList).toBe('2');
        expect(props?.sections.at(0)?.data.at(0)?.isSelected).toBe(false);
        // ...and the newly picked admin only got the checkmark, staying in the admins section.
        const admin = props?.sections.at(1)?.data.find((member) => member.keyForList === '3');
        expect(admin?.isSelected).toBe(true);
    });

    it('pins the saved payer to the top of the search results', () => {
        render(pageElement());

        // Searching collapses the two sections into one filtered list.
        act(() => {
            getListProps()?.textInputOptions?.onChangeText?.('Test');
        });

        const props = getListProps();
        // The saved payer leads the filtered results instead of appearing after the admins.
        expect(props?.sections.at(0)?.data.at(0)?.keyForList).toBe('2');
    });

    it('keeps the saved payer in the top section (not the unsaved pick) when the page regains focus', () => {
        render(pageElement());

        // Pick a different admin without saving.
        act(() => {
            getListProps()?.onSelectRow({keyForList: '3', accountID: 3});
        });

        // Simulate returning to the page (e.g. after toggling a setting), which fires the focus effect.
        act(() => {
            mockFocus.callback?.();
        });

        const props = getListProps();
        // The saved payer stays alone at the top section; the unsaved pick must not jump there.
        expect(props?.sections.at(0)?.data.at(0)?.keyForList).toBe('2');
        expect(props?.sections.at(0)?.data.at(0)?.isSelected).toBe(false);
        // The unsaved pick keeps only the checkmark, still in the admins section.
        const admin = props?.sections.at(1)?.data.find((member) => member.keyForList === '3');
        expect(admin?.isSelected).toBe(true);
    });

    it('selects the saved payer when it arrives after the page has opened', () => {
        // Given a page that opened with the owner as the payer, because the payer of the workspace had not arrived yet
        const {rerender} = render(pageElement({...POLICY, owner: 'admin@test.com', achAccount: undefined}));

        // When the saved payer arrives
        rerender(pageElement({...POLICY, owner: 'admin@test.com'}));

        // Then that payer is selected, because saving the owner would replace a payer that nobody changed
        const members = getListProps()?.sections.flatMap((section) => section.data);
        expect(members?.filter((member) => member.isSelected).map((member) => member.keyForList)).toEqual(['2']);
    });
});
