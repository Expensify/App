import {fireEvent, render, screen} from '@testing-library/react-native';

import useApprovalWorkflows from '@hooks/useApprovalWorkflows';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import useWorkspaceMembers from '@hooks/useWorkspaceMembers';

import setTableColumns from '@libs/actions/TableColumns';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import WorkspaceMembersColumnsSettingsPage from '@pages/workspace/members/WorkspaceMembersColumnsSettingsPage';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';

import type {PropsWithChildren} from 'react';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';

import type * as TestHelper from '../../../utils/TestHelper';

import createMock from '../../../utils/createMock';

jest.mock('@hooks/useLocalize', () => {
    const {translateLocal, localeCompare} = jest.requireActual<typeof TestHelper>('../../../utils/TestHelper');
    return () => ({translate: translateLocal, localeCompare, toLocaleOrdinalWithWords: (value: number) => String(value)});
});
jest.mock('@pages/workspace/AccessOrNotFoundWrapper', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@hooks/useApprovalWorkflows', () => jest.fn());
jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@hooks/usePolicy', () => jest.fn());
jest.mock('@hooks/useWorkspaceMembers', () => jest.fn());
jest.mock('@libs/actions/TableColumns', () => ({__esModule: true, default: jest.fn()}));

const POLICY_ID = 'policy-1';
const TABLE_ID = CONST.TABLES.WORKSPACE_CUSTOM_COLUMNS_TABLE_IDS.MEMBERS;

// Control makes the custom fields available, while approvals off and a non-admin role make Approver and Bank account unavailable
const POLICY = createMock<Policy>({id: POLICY_ID, type: CONST.POLICY.TYPE.CORPORATE, role: CONST.POLICY.ROLE.USER, approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL});
const MEMBER_WITH_CUSTOM_FIELD_1 = createMock<ReturnType<typeof useWorkspaceMembers>>([{policyEmployee: {employeeUserID: 'EMP-777'}}]);

function getPage() {
    const navigation = createMock<PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.MEMBERS_COLUMNS_SETTINGS>['navigation']>({});
    return (
        <NavigationContainer>
            <WorkspaceMembersColumnsSettingsPage
                route={{key: 'columns', name: SCREENS.WORKSPACE.MEMBERS_COLUMNS_SETTINGS, params: {policyID: POLICY_ID}}}
                navigation={navigation}
            />
        </NavigationContainer>
    );
}

function renderPage(savedColumns?: string[]) {
    jest.mocked(useOnyx).mockImplementation((key) => [key === ONYXKEYS.NVP_TABLE_COLUMNS && savedColumns ? savedColumns : undefined, {status: 'loaded'}]);
    return render(getPage());
}

function isChecked(label: string) {
    return screen.queryAllByRole('checkbox', {name: label, checked: true}).length > 0;
}

beforeAll(async () => {
    await IntlStore.load('en');
});

describe('WorkspaceMembersColumnsSettingsPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
        jest.mocked(usePolicy).mockReturnValue(POLICY);
        jest.mocked(useWorkspaceMembers).mockReturnValue([]);
        jest.mocked(useApprovalWorkflows).mockReturnValue(createMock<ReturnType<typeof useApprovalWorkflows>>({enforcedApprovalWorkflows: []}));
    });

    it('starts from the default columns when nothing is saved', () => {
        // Given no saved columns
        // When the page opens
        renderPage();

        // Then the default columns are checked and there is no reset
        expect([isChecked('Member'), isChecked('Role'), isChecked('Custom field 1'), isChecked('Custom field 2')]).toEqual([true, true, false, false]);
        expect(screen.queryByText('Reset columns')).toBeNull();
    });

    it('starts from the saved columns', () => {
        // Given saved columns with Custom field 1
        // When the page opens
        renderPage(['member', 'customField1', 'role']);

        // Then the saved columns are checked and the reset is offered
        expect([isChecked('Member'), isChecked('Custom field 1'), isChecked('Role'), isChecked('Custom field 2')]).toEqual([true, true, true, false]);
        expect(screen.getByText('Reset columns')).toBeOnTheScreen();
    });

    it('saves nothing when the user saves without changes after the table columns change', () => {
        // Given the page open with the default columns
        const {rerender} = renderPage();

        // When a member gets a Custom field 1 value, which adds Custom field 1 to the table, and the user saves without changes
        jest.mocked(useWorkspaceMembers).mockReturnValue(MEMBER_WITH_CUSTOM_FIELD_1);
        rerender(getPage());
        fireEvent.press(screen.getByText('Save'));

        // Then nothing is saved and the page closes
        expect(setTableColumns).not.toHaveBeenCalled();
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });

    it('saves the changed columns', () => {
        // Given the page open with the default columns
        renderPage();

        // When the user checks Custom field 2 and saves
        fireEvent.press(screen.getByText('Custom field 2'));
        fireEvent.press(screen.getByText('Save'));

        // Then the new columns are saved
        expect(setTableColumns).toHaveBeenCalledWith(TABLE_ID, ['member', 'role', 'customField2'], undefined);
    });

    it('clears the saved columns on reset', () => {
        // Given saved columns
        renderPage(['member', 'customField1', 'role']);

        // When the user resets them
        fireEvent.press(screen.getByText('Reset columns'), {preventDefault: jest.fn()});

        // Then an empty list is saved and the page closes
        expect(setTableColumns).toHaveBeenCalledWith(TABLE_ID, [], ['member', 'customField1', 'role']);
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });
});
