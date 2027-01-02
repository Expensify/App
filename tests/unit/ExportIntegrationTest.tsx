import {act, render} from '@testing-library/react-native';

import MockAnchorPressOverrideContext from '@components/HTMLEngineProvider/HTMLRenderers/AnchorPressOverrideContext';
import ExportIntegration from '@components/ReportActionItem/ExportIntegration';

import {explain, navigateToAndOpenChildReport} from '@libs/actions/Report';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import React, {useContext as mockUseContext} from 'react';
import Onyx from 'react-native-onyx';

import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const mockTranslate = translateLocal;
const mockMessage = jest.fn<null, [{message: string}]>(() => null);
let mockGetAnchorOverride: ((href: string, attributes?: Record<string, string>) => (() => void) | undefined) | undefined;
jest.mock('@pages/inbox/report/ReportActionItemMessageWithExplain', () => (props: {message: string}) => {
    mockGetAnchorOverride = mockUseContext(MockAnchorPressOverrideContext);
    return mockMessage(props);
});
jest.mock('@hooks/useLocalize', () => () => ({translate: mockTranslate}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1}));
jest.mock('@hooks/useDelegateAccountID', () => () => undefined);
jest.mock('@hooks/useIsInSidePanel', () => () => false);
jest.mock('@hooks/useSidePanelActions', () => () => ({openSidePanel: jest.fn()}));
jest.mock('@libs/actions/Report', () => ({navigateToAndOpenChildReport: jest.fn(), explain: jest.fn()}));

function buildAction(childReportID?: string, reasoning?: string): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION> {
    const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION> = {
        actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
        reportActionID: 'export-action',
        actorAccountID: 1,
        created: '2026-12-01 10:00:00.000',
        childReportID,
        message: [],
    };
    Object.assign(action, {
        originalMessage: {
            label: CONST.EXPORT_LABELS.QBO,
            lastModified: action.created,
            reasoning,
            nonReimbursableUrls: ['https://qbo.intuit.com/app/expense?txnId=1', 'https://qbo.intuit.com/app/expense?txnId=2'],
            nonReimbursableTransactionIDs: [['1'], ['2']],
        },
    });
    return action;
}

describe('ExportIntegration thread navigation', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        IntlStore.load(CONST.LOCALES.DEFAULT);
        return waitForBatchedUpdates();
    });
    beforeEach(async () => {
        jest.clearAllMocks();
        mockGetAnchorOverride = undefined;
        await Onyx.clear();
    });

    it.each([
        {childReportID: undefined, reasoning: undefined},
        {childReportID: '456', reasoning: undefined},
        {childReportID: undefined, reasoning: 'Export reasoning'},
    ])('opens the export thread without Explain: %j', async ({childReportID, reasoning}) => {
        // Given a fresh or existing export discussion, with or without reasoning
        const action = buildAction(childReportID, reasoning);
        const originalReport: Report = {reportID: '123'};
        const childReport: Report | undefined = childReportID ? {reportID: childReportID} : undefined;
        if (childReport) {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${childReportID}`, childReport);
        }
        render(
            <ExportIntegration
                action={action}
                originalReport={originalReport}
            />,
        );
        expect(mockMessage.mock.calls.at(-1)?.[0].message).toContain(`${CONST.EXPORT_INTEGRATION_THREAD_LINK_ATTRIBUTE}="true"`);
        const openThread = mockGetAnchorOverride?.('https://qbo.intuit.com/app/expenses', {[CONST.EXPORT_INTEGRATION_THREAD_LINK_ATTRIBUTE]: 'true'});
        if (!openThread) {
            throw new Error('Expected an export thread link handler');
        }

        // When the company card link is pressed through the shared HTML anchor context
        await act(async () => {
            openThread();
            await waitForBatchedUpdates();
        });

        // Then the existing open/create helper gets the owning report, not the explanation flow
        expect(navigateToAndOpenChildReport).toHaveBeenCalledWith(
            childReport,
            action,
            originalReport,
            1,
            undefined,
            expect.anything(),
            expect.anything(),
            undefined,
            undefined,
            undefined,
            undefined,
        );
        expect(explain).not.toHaveBeenCalled();
        expect(mockGetAnchorOverride?.('https://example.com/expense')).toBeUndefined();
    });
});
