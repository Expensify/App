import {render, waitFor} from '@testing-library/react-native';

import type {DropdownOption, ReportExportType} from '@components/ButtonWithDropdownMenu/types';
import ExportWithDropdownMenu from '@components/ReportActionItem/ExportWithDropdownMenu';

import {exportToIntegration, markAsManuallyExported} from '@libs/actions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

const REPORT_ID = '1001';
const POLICY_ID = 'policy1';
// The displayed report can be a stale Search snapshot, so it still says the report isn't exported.
const mockReport = {reportID: REPORT_ID, policyID: POLICY_ID, reportName: 'Approved report', isExportedToIntegration: false} as Report;

// Captures the props ExportWithDropdownMenu hands to the dropdown so the test can fire `onPress` for a
// specific export option without rendering the real menu.
const mockDropdownProps: {current: {onPress?: (event: unknown, value: ReportExportType) => void; options?: Array<DropdownOption<ReportExportType>>} | undefined} = {current: undefined};
jest.mock('@components/ButtonWithDropdownMenu', () => ({
    __esModule: true,
    default: (props: {onPress?: (event: unknown, value: ReportExportType) => void}) => {
        mockDropdownProps.current = props;
        return null;
    },
}));

const mockShowConfirmModal = jest.fn();
jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: () => ({showConfirmModal: mockShowConfirmModal}),
}));

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key}),
}));

jest.mock('@hooks/useOnyx', () => ({__esModule: true, default: jest.fn(() => [undefined])}));

jest.mock('@libs/actions/Report', () => ({
    exportToIntegration: jest.fn(),
    markAsManuallyExported: jest.fn(),
}));

jest.mock('@libs/actions/Policy/Policy', () => ({savePreferredExportMethod: jest.fn()}));

// The report is already exported, which is the state that used to trigger the "export again" confirmation for
// BOTH dropdown options.
jest.mock('@libs/ReportUtils', () => ({
    canBeExported: () => true,
    isExported: () => true,
    getIntegrationIcon: () => undefined,
}));

describe('ExportWithDropdownMenu', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        mockDropdownProps.current = undefined;
        mockShowConfirmModal.mockResolvedValue({action: 'CONFIRM'});
    });

    const renderMenu = () =>
        render(
            <ExportWithDropdownMenu
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                report={mockReport}
                reportActions={undefined}
                connectionName={CONST.POLICY.CONNECTIONS.NAME.QBO}
            />,
        );

    it('marks an already-exported report as manually exported without showing the export-again modal', async () => {
        /**
         * Given: an already-exported report on a QuickBooks Online workspace, shown in the report preview's
         *        export dropdown.
         *
         * When: the user picks "Mark as exported".
         *
         * Then: MarkAsExported runs straight away. The "export again" copy warns that the report is about to be
         *       exported to QuickBooks Online again, which never happens for this action.
         */
        // The live report is already exported, while the displayed snapshot still says it isn't
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {...mockReport, isExportedToIntegration: true});
        renderMenu();

        mockDropdownProps.current?.onPress?.(undefined, CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED);

        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        // The live export state goes along, not the snapshot's, so a failed request restores what other views show
        await waitFor(() => {
            expect(markAsManuallyExported).toHaveBeenCalledWith([{reportID: REPORT_ID, isExportedToIntegration: true}], CONST.POLICY.CONNECTIONS.NAME.QBO, undefined);
        });
        expect(exportToIntegration).not.toHaveBeenCalled();
    });

    it('still shows the export-again confirmation before re-exporting to the integration', async () => {
        /**
         * Given: the same already-exported report.
         *
         * When: the user picks the real "Export to QuickBooks Online" option.
         *
         * Then: the export-again confirmation is shown first and the report is exported only after it is
         *       confirmed — this path is deliberately unchanged.
         */
        renderMenu();

        mockDropdownProps.current?.onPress?.(undefined, CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION);

        expect(mockShowConfirmModal).toHaveBeenCalledWith(
            expect.objectContaining({
                title: 'workspace.exportAgainModal.title',
                prompt: 'workspace.exportAgainModal.description',
            }),
        );

        // Flush the modal promise chain, then confirm the export ran.
        await Promise.resolve();
        expect(exportToIntegration).toHaveBeenCalledWith(REPORT_ID, CONST.POLICY.CONNECTIONS.NAME.QBO, undefined);
        expect(markAsManuallyExported).not.toHaveBeenCalled();
    });
});
