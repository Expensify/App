import {render} from '@testing-library/react-native';

import OptionRowLHNContent from '@components/LHNOptionsList/OptionRowLHN/OptionRowLHNContent';
import type {OptionRowLHNProps} from '@components/LHNOptionsList/types';

import {shouldShowMarkAsDone} from '@libs/ReportUtils';
import type {OptionData} from '@libs/ReportUtils';
import SidebarUtils from '@libs/SidebarUtils';

import CONST from '@src/CONST';
import type {Policy, Report} from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

import React from 'react';

import createMock from '../utils/createMock';

const mockOnRowRender = jest.fn<void, [OptionRowLHNProps]>();

// Record the props each row passes down instead of rendering the full row UI.
jest.mock('@components/LHNOptionsList/OptionRowLHN/OptionRowLHN', () => ({
    __esModule: true,
    default: (props: OptionRowLHNProps) => {
        mockOnRowRender(props);
        return null;
    },
}));

// The styles are only used for the placeholder row, which these tests never render.
jest.mock('@hooks/useThemeStyles', () => ({
    __esModule: true,
    default: () => ({}),
}));

// The option data decides which action badge the row shows, so each test sets it directly.
jest.mock('@libs/SidebarUtils', () => ({
    __esModule: true,
    default: {getOptionData: jest.fn()},
}));

// The real shouldShowMarkAsDone scans the approval rules, so the mock records whether the row asked for it at all.
jest.mock('@libs/ReportUtils', () => ({
    __esModule: true,
    shouldShowMarkAsDone: jest.fn(() => true),
}));

const report = createMock<Report>({reportID: '1', type: CONST.REPORT.TYPE.EXPENSE});
const policy = createMock<Policy>({id: 'policy1', approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL});

function renderRow(actionBadge: ValueOf<typeof CONST.REPORT.ACTION_BADGE> | undefined) {
    jest.mocked(SidebarUtils.getOptionData).mockReturnValue(createMock<OptionData>({reportID: report.reportID, actionBadge}));
    render(
        <OptionRowLHNContent
            optionDataParams={createMock<Parameters<typeof SidebarUtils.getOptionData>[0]>({report, policy, isTrackIntentUser: true, rules: {}})}
            isReportFocused={false}
            hasDraftComment={false}
            testID={0}
            viewMode={CONST.OPTION_MODE.DEFAULT}
            isIOUReport={false}
            reportPreviewSenderID={undefined}
        />,
    );
    return mockOnRowRender.mock.lastCall?.at(0);
}

describe('OptionRowLHNContent', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('does not check Mark as done for a row without the Submit badge', () => {
        // Given a row whose report shows the Approve badge instead of Submit

        // When the row renders
        const rowProps = renderRow(CONST.REPORT.ACTION_BADGE.APPROVE);

        // Then the row skips shouldShowMarkAsDone, which would scan the approval rules for a copy that only replaces the Submit badge
        expect(shouldShowMarkAsDone).not.toHaveBeenCalled();
        expect(rowProps?.shouldShowMarkAsDoneCopy).toBe(false);
    });

    it('shows the Mark as done copy for a row with the Submit badge', () => {
        // Given a row for one of the user's own reports that still needs to be submitted

        // When the row renders
        const rowProps = renderRow(CONST.REPORT.ACTION_BADGE.SUBMIT);

        // Then the row asks shouldShowMarkAsDone, because the Submit badge is the one the Mark as done copy replaces
        expect(shouldShowMarkAsDone).toHaveBeenCalledWith({report, policy, isTrackIntentUser: true, rules: {}});
        expect(rowProps?.shouldShowMarkAsDoneCopy).toBe(true);
    });
});
