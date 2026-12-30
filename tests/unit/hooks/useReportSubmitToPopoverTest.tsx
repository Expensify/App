import {act, renderHook} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useReportSubmitToPopover from '@hooks/useReportSubmitToPopover';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const REPORT_ID = 'report1';
const POLICY_ID = 'policy1';
const OWNER_ACCOUNT_ID = 1;
const OWNER_EMAIL = 'owner@test.com';

/** Counts how many times the approval rule scan enumerates the workspace rules. */
const mockApprovalRulesScan = {count: 0};

jest.mock('@hooks/usePolicyApprovalRules', () => {
    const scanCountingRules = new Proxy(
        {},
        {
            ownKeys: (target) => {
                mockApprovalRulesScan.count++;
                return Reflect.ownKeys(target);
            },
        },
    );
    return () => scanCountingRules;
});

function wrapper({children}: {children: React.ReactNode}) {
    return (
        <OnyxListItemProvider>
            <LocaleContextProvider>{children}</LocaleContextProvider>
        </OnyxListItemProvider>
    );
}

describe('useReportSubmitToPopover', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    /** An expense report whose owner and workspace are loaded, so the hook can find who the report submits to. */
    async function setUpExpenseReport() {
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
                reportID: REPORT_ID,
                policyID: POLICY_ID,
                ownerAccountID: OWNER_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                id: POLICY_ID,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            });
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[OWNER_ACCOUNT_ID]: {accountID: OWNER_ACCOUNT_ID, login: OWNER_EMAIL}});
        });
        mockApprovalRulesScan.count = 0;
    }

    it('does not scan the approval rules while the popover has never opened', async () => {
        // Given an expense report with its owner and workspace loaded
        await setUpExpenseReport();

        // When a Submit button that hosts the popover renders it closed
        const {result} = renderHook(() => useReportSubmitToPopover({reportID: REPORT_ID}), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // Then the approval rules are never scanned, because who the report submits to only keys the content of a mounted popover
        expect(result.current.reportSubmitToPopover).toBeNull();
        expect(mockApprovalRulesScan.count).toBe(0);
    });

    it('scans the approval rules once the popover opens', async () => {
        // Given an expense report with its owner and workspace loaded, and its Submit button rendered
        await setUpExpenseReport();
        const {result} = renderHook(() => useReportSubmitToPopover({reportID: REPORT_ID}), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // When the user opens the submit-to popover
        await act(async () => {
            result.current.openReportSubmitToPopover();
        });
        await waitForBatchedUpdatesWithAct();

        // Then the popover mounts and the approval rules are scanned, so a new submit-to route still remounts its content
        expect(result.current.isReportSubmitToPopoverVisible).toBe(true);
        expect(result.current.reportSubmitToPopover).not.toBeNull();
        expect(mockApprovalRulesScan.count).toBeGreaterThan(0);
    });

    it('drops only the Submit press that dismissed the popover, in the same tick', async () => {
        // Given a submit-to popover that a Search row press just dismissed, before React has re-rendered the guard state
        const {result} = renderHook(() => useReportSubmitToPopover({reportID: REPORT_ID}), {wrapper});
        await waitForBatchedUpdatesWithAct();
        const {closeReportSubmitToPopover, interceptSearchSubmitPress} = result.current;
        closeReportSubmitToPopover();

        // When the row checks the press that closed the popover, then checks a later press, then an action that is not Submit
        const isFirstSubmitIgnored = interceptSearchSubmitPress(CONST.SEARCH.ACTION_TYPES.SUBMIT);
        const isSecondSubmitIgnored = interceptSearchSubmitPress(CONST.SEARCH.ACTION_TYPES.SUBMIT);
        const isViewIgnored = interceptSearchSubmitPress(CONST.SEARCH.ACTION_TYPES.VIEW);

        // Then only the first Submit press is dropped, because the dismiss click must not reopen the popover, while View never waits on the guard
        expect(isFirstSubmitIgnored).toBe(true);
        expect(isSecondSubmitIgnored).toBe(false);
        expect(isViewIgnored).toBe(false);
    });

    it('resets the one-shot guard in a microtask, so rows must check it before their first await', async () => {
        // Given a submit-to popover that was just dismissed
        const {result} = renderHook(() => useReportSubmitToPopover({reportID: REPORT_ID}), {wrapper});
        await waitForBatchedUpdatesWithAct();
        const {closeReportSubmitToPopover, interceptSearchSubmitPress} = result.current;
        closeReportSubmitToPopover();

        // When a row checks the guard only after awaiting something
        await Promise.resolve();
        const isSubmitIgnoredAfterAwait = interceptSearchSubmitPress(CONST.SEARCH.ACTION_TYPES.SUBMIT);

        // Then the one-shot guard is already gone, which is why the row handlers call it before any Onyx read
        expect(isSubmitIgnoredAfterAwait).toBe(false);
    });
});
