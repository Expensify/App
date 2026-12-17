import {act, render} from '@testing-library/react-native';

import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import SubmitPrimaryAction from '@components/MoneyReportHeaderPrimaryAction/SubmitPrimaryAction';

import {isSubmitPolicy} from '@libs/PolicyUtils';

import {submitReport} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const CURRENT_USER_ACCOUNT_ID = 1;
const REPORT_ID = '1001';
const POLICY_ID = 'policy1';
const USER_BILLING_GRACE_PERIOD_END_KEY = `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}1` as const;
const USER_BILLING_GRACE_PERIOD_END = {value: 1700000001};
const OWNER_BILLING_GRACE_PERIOD_END = 1700000000;
const AMOUNT_OWED = 1500;
const DELEGATE_EMAIL = 'copilot@test.com';

const report = {
    reportID: REPORT_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    policyID: POLICY_ID,
    ownerAccountID: CURRENT_USER_ACCOUNT_ID,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
} as Report;
const policy: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), id: POLICY_ID};

const mockSubmitButtonProps: {current?: {onPress: () => Promise<void>}} = {};
jest.mock('@components/AnimatedSubmitButton', () => ({
    __esModule: true,
    default: (props: {onPress: () => Promise<void>}) => {
        mockSubmitButtonProps.current = props;
        return null;
    },
}));
const mockDropdownOptions: {current?: Array<DropdownOption<string>>} = {};
jest.mock('@components/ButtonWithDropdownMenu', () => ({
    __esModule: true,
    default: (props: {options: Array<DropdownOption<string>>}) => {
        mockDropdownOptions.current = props.options;
        return null;
    },
}));
const mockOpenReportSubmitToPopover = jest.fn();
jest.mock('@components/ReportSubmitToPopoverAnchor', () => ({
    __esModule: true,
    ReportSubmitToPopoverAnchor: ({children}: {children: React.ReactNode}) => children,
    useOpenReportSubmitToPopover: () => mockOpenReportSubmitToPopover,
}));
jest.mock('@components/PaymentAnimationsContext', () => ({
    usePaymentAnimationsContext: () => ({isSubmittingAnimationRunning: false, stopAnimation: jest.fn(), startSubmittingAnimation: jest.fn()}),
}));
jest.mock('@components/MoneyReportHeaderModalsContext', () => ({
    useMoneyReportHeaderModals: () => ({openPDFDownload: jest.fn(() => Promise.resolve()), showOfflineModal: jest.fn()}),
}));
jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => ({}),
    useSearchResultsContext: () => ({}),
}));
jest.mock('@userActions/IOU/ReportWorkflow', () => ({
    __esModule: true,
    submitReport: jest.fn(),
    retractReport: jest.fn(),
    setPreferredReportSubmissionMethod: jest.fn(),
}));
jest.mock('@libs/PolicyUtils', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- partial mock of the real module
    const actual = jest.requireActual('@libs/PolicyUtils');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return -- spread the real module and override selected exports
    return {
        ...actual,
        __esModule: true,
        hasDynamicExternalWorkflow: jest.fn(() => false),
        isSubmitPolicy: jest.fn(() => false),
    };
});
jest.mock('@hooks/useConfirmSubmitReportViolations', () => ({
    __esModule: true,
    default: () => (submit: (shouldResolveAcknowledgedViolations: boolean) => void) => submit(false),
}));
jest.mock('@hooks/useTransactionsAndViolationsForReport', () => ({__esModule: true, default: () => ({transactions: {}, violations: {}})}));
jest.mock('@hooks/useConfirmModal', () => ({__esModule: true, default: () => ({showConfirmModal: jest.fn()})}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({__esModule: true, default: () => ({accountID: CURRENT_USER_ACCOUNT_ID, email: 'submitter@test.com'})}));
jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: () => ({getCurrencyDecimals: () => 2})}));
jest.mock('@hooks/useStrictPolicyRules', () => ({__esModule: true, default: () => ({areStrictPolicyRulesEnabled: false})}));
jest.mock('@hooks/usePermissions', () => ({__esModule: true, default: () => ({isBetaEnabled: () => false})}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@hooks/useNetwork', () => ({__esModule: true, default: () => ({isOffline: false})}));
jest.mock('@hooks/useDelegateAccountID', () => ({__esModule: true, default: () => undefined}));
jest.mock('@hooks/usePersonalDetails', () => ({usePersonalDetail: () => [undefined]}));
jest.mock('@hooks/usePersonalDetailByLogin', () => ({useGetPersonalDetailsByLogin: () => () => ({})}));
jest.mock('@hooks/useSearchShouldCalculateTotals', () => ({__esModule: true, default: () => false}));
jest.mock('@hooks/useShouldReturnTripRooms', () => ({__esModule: true, default: () => false}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));

async function renderSubmitAction() {
    await act(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.set(USER_BILLING_GRACE_PERIOD_END_KEY, USER_BILLING_GRACE_PERIOD_END);
        await Onyx.set(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, AMOUNT_OWED);
        await Onyx.set(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END, OWNER_BILLING_GRACE_PERIOD_END);
        await Onyx.set(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: DELEGATE_EMAIL}});
    });
    render(<SubmitPrimaryAction reportID={REPORT_ID} />);
    await waitForBatchedUpdatesWithAct();
}

describe('SubmitPrimaryAction', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.mocked(isSubmitPolicy).mockReturnValue(false);
    });

    afterEach(async () => {
        jest.clearAllMocks();
        mockSubmitButtonProps.current = undefined;
        mockDropdownOptions.current = undefined;
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('submits with the stored billing state and copilot', async () => {
        // Given a draft report on a Collect workspace, an unpaid bill in its grace period, and a copilot acting for the user
        await renderSubmitAction();

        // When the user submits the report
        await act(async () => {
            await mockSubmitButtonProps.current?.onPress();
        });

        // Then the submission gets the stored billing state and copilot email
        expect(submitReport).toHaveBeenCalledWith(
            expect.objectContaining({
                userBillingGracePeriodEnds: {[USER_BILLING_GRACE_PERIOD_END_KEY]: USER_BILLING_GRACE_PERIOD_END},
                amountOwed: AMOUNT_OWED,
                ownerBillingGracePeriodEnd: OWNER_BILLING_GRACE_PERIOD_END,
                delegateEmail: DELEGATE_EMAIL,
            }),
        );
    });

    it.each([CONST.REPORT.SUBMISSION_METHOD.SUBMIT, CONST.REPORT.SUBMISSION_METHOD.SUBMIT_VIA_PDF])('runs the %s menu option at the press, since it reads Onyx', async (method) => {
        // Given a draft report the user submits on a Submit workspace, which offers Submit and Submit via PDF
        jest.mocked(isSubmitPolicy).mockReturnValue(true);

        // When the submit menu renders
        await renderSubmitAction();

        // Then the option asks the menu for its hide promise
        expect(mockDropdownOptions.current?.find((option) => option.value === method)?.shouldPassMenuHidden).toBe(true);
    });

    it('reads the billing state at the press and submits via PDF once the menu has hidden', async () => {
        // Given a draft report the user submits on a Submit workspace, and Submit via PDF picked from a menu that is still hiding
        jest.mocked(isSubmitPolicy).mockReturnValue(true);
        await renderSubmitAction();
        const submitViaPDF = mockDropdownOptions.current?.find((option) => option.value === CONST.REPORT.SUBMISSION_METHOD.SUBMIT_VIA_PDF);
        const menuHidden = Promise.withResolvers<void>();
        let submission: void | Promise<void> | undefined;

        // When the user picks Submit via PDF and the amount owed changes before the menu has hidden
        await act(async () => {
            submission = submitViaPDF?.onSelected?.(menuHidden.promise);
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, 0);
        });

        // Then nothing is submitted while the menu is on screen
        expect(submitReport).not.toHaveBeenCalled();

        // When the menu has hidden
        await act(async () => {
            menuHidden.resolve();
            await submission;
        });

        // Then the submission uses the amount owed from the press
        expect(submitReport).toHaveBeenCalledWith(expect.objectContaining({amountOwed: AMOUNT_OWED, shouldExportToPDF: true}));
    });

    it('opens the submit popover from the Submit option once the menu has hidden', async () => {
        // Given a draft report the user submits on a Submit workspace, and Submit picked from a menu that is still hiding
        jest.mocked(isSubmitPolicy).mockReturnValue(true);
        await renderSubmitAction();
        const submit = mockDropdownOptions.current?.find((option) => option.value === CONST.REPORT.SUBMISSION_METHOD.SUBMIT);
        const menuHidden = Promise.withResolvers<void>();
        let submission: void | Promise<void> | undefined;

        // When the user picks Submit
        await act(async () => {
            submission = submit?.onSelected?.(menuHidden.promise);
        });

        // Then the submit popover doesn't open over the hiding menu
        expect(mockOpenReportSubmitToPopover).not.toHaveBeenCalled();

        // When the menu has hidden
        await act(async () => {
            menuHidden.resolve();
            await submission;
        });

        // Then the submit popover opens
        expect(mockOpenReportSubmitToPopover).toHaveBeenCalledTimes(1);
    });
});
