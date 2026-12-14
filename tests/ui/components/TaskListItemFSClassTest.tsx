import {render} from '@testing-library/react-native';

import FSClassView from '@components/FSClassView';
import TaskListItem from '@components/Search/SearchList/ListItem/TaskListItem';
import type {TaskListItemType} from '@components/Search/SearchList/ListItem/types';

import CONST from '@src/CONST';
import type {Report} from '@src/types/onyx';

import type {PropsWithChildren} from 'react';

import React from 'react';

const PARENT_REPORT_ID = 'parent-1';
let mockParentReport: Partial<Report> | undefined;

jest.mock('@components/Avatar/UserAvatar', () => jest.fn(() => null));
jest.mock('@components/Badge', () => jest.fn(() => null));
jest.mock('@components/Icon', () => jest.fn(() => null));
jest.mock('@components/Search/SearchList/ListItem/AvatarWithTextCell', () => jest.fn(() => null));
jest.mock('@components/Search/SearchList/ListItem/DateCell', () => jest.fn(() => null));
jest.mock('@components/Search/SearchList/ListItem/UserInfoCell', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItemComposed', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@components/TextWithTooltip', () => jest.fn(() => null));

jest.mock('@components/OnyxListItemProvider', () => ({useSession: () => ({accountID: 1})}));
jest.mock('@components/Search/SearchSelectionProvider', () => ({useRowSelection: () => ({isSelected: false})}));
jest.mock('@hooks/useHasOutstandingChildTask', () => jest.fn(() => false));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({ArrowRightLong: 'arrow'})}));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
// The row reads its parent chat through a selector, so the mock applies the selector to the chat stored under that key
jest.mock('@hooks/useOnyx', () =>
    jest.fn((key: string, options?: {selector?: (value: unknown) => unknown}) => {
        const value = key === `report_${PARENT_REPORT_ID}` ? mockParentReport : undefined;
        return [options?.selector ? options.selector(value) : value];
    }),
);
jest.mock('@hooks/useParentReport', () => jest.fn(() => undefined));
jest.mock('@hooks/useParentReportAction', () => jest.fn(() => undefined));
jest.mock('@hooks/useReportIsArchived', () => jest.fn(() => false));
jest.mock('@hooks/useResponsiveLayout', () => jest.fn(() => ({isLargeScreenWidth: true})));
jest.mock('@hooks/useStyleUtils', () => jest.fn(() => new Proxy({}, {get: () => () => ({})})));
jest.mock('@hooks/useTheme', () => jest.fn(() => ({icon: '', reportStatusBadge: {paid: {backgroundColor: '', textColor: ''}}})));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => new Proxy({}, {get: () => ({})})));
jest.mock('@libs/actions/Task', () => ({canActionTask: () => false, completeTask: jest.fn()}));
// Masks a self DM like the real library does, which keeps the test about how the row gets its chat, not about the masking rules
jest.mock('@libs/Fullstory', () => ({
    __esModule: true,
    default: {getChatFSClass: (report?: Partial<Report>) => (report?.chatType === 'selfDM' ? 'fs-mask' : 'fs-unmask')},
}));

const TASK_ITEM = {
    keyForList: 'task-1',
    type: CONST.SEARCH.DATA_TYPES.TASK,
    accountID: 1,
    created: '2026-10-02 12:00:00',
    description: 'Call the clinic',
    managerID: 1,
    parentReportID: PARENT_REPORT_ID,
    reportID: 'task-1',
    reportName: 'Book the appointment',
    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
    statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
    assignee: {accountID: 1, avatar: 'assignee.png'},
    createdBy: {accountID: 1, avatar: 'creator.png'},
    formattedAssignee: 'Me',
    formattedCreatedBy: 'Me',
    parentReportName: 'Self DM',
    parentReportIcon: {source: 'chat.png', type: CONST.ICON_TYPE_AVATAR, name: 'Self DM', id: 3},
    report: {reportID: 'task-1'},
    shouldShowYear: false,
} as TaskListItemType;

function renderTaskItem() {
    return render(
        <TaskListItem
            item={TASK_ITEM}
            showTooltip={false}
            onSelectRow={jest.fn()}
            delegateAccountID={undefined}
        />,
    );
}

describe('TaskListItem FullStory class', () => {
    it('masks a task from a masked chat', () => {
        // Given a task created in a self DM, which is masked in FullStory, and that chat stored in Onyx
        mockParentReport = {reportID: PARENT_REPORT_ID, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM};

        // When its Search row renders
        const renderResult = renderTaskItem();

        // Then the row reads the chat itself and takes its class, so the task's title and description are masked like the chat
        expect(renderResult.UNSAFE_getByType(FSClassView).props.forwardedFSClass).toBe(CONST.FULLSTORY.CLASS.MASK);
    });

    it('leaves a task from an unmasked chat unmasked', () => {
        // Given a task created in a workspace chat, which isn't masked
        mockParentReport = {reportID: PARENT_REPORT_ID, chatType: CONST.REPORT.CHAT_TYPE.POLICY_ADMINS};

        // When its Search row renders
        const renderResult = renderTaskItem();

        // Then the row stays unmasked like its chat
        expect(renderResult.UNSAFE_getByType(FSClassView).props.forwardedFSClass).toBe(CONST.FULLSTORY.CLASS.UNMASK);
    });
});
