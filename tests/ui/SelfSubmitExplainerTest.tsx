import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import MoneyReportHeaderModalsContext from '@components/MoneyReportHeaderModalsContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import SelfSubmitExplainer from '@components/SelfSubmitExplainer';

import useShouldSuppressPromotionalUI from '@hooks/useShouldSuppressPromotionalUI';
import useSubmitToEmployerAfterRetract from '@hooks/useSubmitToEmployerAfterRetract';

import {exportReportToPDF} from '@libs/actions/Report';
import {dismissProductTraining} from '@libs/actions/Welcome';
import Navigation from '@libs/Navigation/Navigation';

import {retractReport} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type {Report} from '@src/types/onyx';

import type * as ReactNavigationNative from '@react-navigation/native';
import type {ContextType} from 'react';

import {useIsFocused, useRoute} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import type * as MockReanimatedModalModule from '../utils/mockReanimatedModal';

import createRandomPolicy from '../utils/collections/policies';
import {createRandomReport} from '../utils/collections/reports';
import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native'),
    useIsFocused: jest.fn(),
    useRoute: jest.fn(),
}));
jest.mock('@components/Modal/ReanimatedModal', () => {
    const {default: MockReanimatedModal} = jest.requireActual<typeof MockReanimatedModalModule>('../utils/mockReanimatedModal');
    return MockReanimatedModal;
});
jest.mock('@libs/Navigation/Navigation', () => ({
    isTopmostRouteModalScreen: jest.fn(() => false),
    navigate: jest.fn(),
    getActiveRoute: jest.fn(() => 'r/716146'),
    isNavigationReady: jest.fn(() => Promise.resolve()),
}));
jest.mock('@hooks/useShouldSuppressPromotionalUI');
jest.mock('@libs/actions/Welcome', () => ({dismissProductTraining: jest.fn()}));
jest.mock('@libs/actions/Report', () => ({exportReportToPDF: jest.fn()}));
jest.mock('@userActions/IOU/ReportWorkflow', () => ({retractReport: jest.fn()}));

const ACCOUNT_ID = 1;
const EMAIL = 'submitter@example.com';
const REPORT_ID = '716146';
const TITLE = 'Who should approve this report?';
const NAME = CONST.SELF_SUBMIT_EXPLAINER_TRAINING_MODAL;

const policy = createRandomPolicy(1, CONST.POLICY.TYPE.SUBMIT);
const report: Report = {
    ...createRandomReport(1, undefined),
    reportID: REPORT_ID,
    policyID: policy.id,
    type: CONST.REPORT.TYPE.EXPENSE,
    ownerAccountID: ACCOUNT_ID,
    managerID: ACCOUNT_ID,
    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
};

const openPDFDownload = jest.fn();
const showOfflineModal = jest.fn();
const headerModals = createMock<ContextType<typeof MoneyReportHeaderModalsContext>>({openPDFDownload, showOfflineModal});

function Explainer({isMounted = true}: {isMounted?: boolean}) {
    return (
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, ModalProvider]}>
            <MoneyReportHeaderModalsContext.Provider value={headerModals}>{isMounted && <SelfSubmitExplainer reportID={REPORT_ID} />}</MoneyReportHeaderModalsContext.Provider>
        </ComposeProviders>
    );
}

async function renderExplainer(backTo?: Route) {
    jest.mocked(useRoute).mockReturnValue({key: 'report', name: 'Report', params: {backTo}});
    render(<Explainer />);
    await waitForBatchedUpdatesWithAct();
}

async function press(text: string) {
    // Menu rows ignore a press that carries no event
    fireEvent.press(screen.getByText(text), {});
    await waitForBatchedUpdatesWithAct();
}

describe('SelfSubmitExplainer', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(useIsFocused).mockReturnValue(true);
        jest.mocked(useRoute).mockReturnValue({key: 'report', name: 'Report'});
        jest.mocked(useShouldSuppressPromotionalUI).mockReturnValue(false);
        await act(async () => {
            await Onyx.clear();
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: ACCOUNT_ID, email: EMAIL},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, login: EMAIL}},
                [ONYXKEYS.NVP_PREFERRED_LOCALE]: CONST.LOCALES.EN,
                [ONYXKEYS.NVP_SELF_SUBMIT_EXPLAINER_REPORT_ID]: REPORT_ID,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('opens over a self-submitted report', async () => {
        // Given a report that the user has just submitted to themselves
        // When the report is on screen
        await renderExplainer();

        // Then the explainer opens, but doesn't count as seen until the user closes it
        expect(screen.getByText(TITLE)).toBeTruthy();
        expect(dismissProductTraining).not.toHaveBeenCalled();
    });

    it.each([
        {name: 'the account has already seen it', update: () => Onyx.set(ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING, {[NAME]: {timestamp: '2026-01-01', dismissedMethod: 'x'}})},
        {name: 'the report was not self-submitted', update: () => Onyx.set(ONYXKEYS.NVP_SELF_SUBMIT_EXPLAINER_REPORT_ID, null)},
        {name: 'another report is the one to explain', update: () => Onyx.set(ONYXKEYS.NVP_SELF_SUBMIT_EXPLAINER_REPORT_ID, '2')},
        {
            name: 'the report is open again',
            update: () => Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN}),
        },
        {
            name: 'the server has not confirmed the submit',
            update: () => Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {pendingFields: {nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}),
        },
        {name: 'someone else is now the approver', update: () => Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {managerID: 2})},
        {name: 'the workspace is on another plan', update: () => Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {type: CONST.POLICY.TYPE.TEAM})},
        {name: 'another screen covers the report', update: () => jest.mocked(useIsFocused).mockReturnValue(false)},
        {name: 'promotional UI is suppressed', update: () => jest.mocked(useShouldSuppressPromotionalUI).mockReturnValue(true)},
    ])('stays closed when $name', async ({update}) => {
        // Given a report the explainer has nothing to say about
        await act(async () => {
            await update();
        });

        // When the report is on screen
        await renderExplainer();

        // Then it doesn't open, because its copy would be wrong or a repeat
        expect(screen.queryByText(TITLE)).toBeNull();
    });

    it.each([
        {name: 'stays closed while a Home to-do review is about to move on to the next report', backTo: ROUTES.HOME, reportIDs: [REPORT_ID, '2'], isShown: false},
        {name: 'opens for a report outside of the stored Home to-do review', backTo: ROUTES.HOME, reportIDs: ['2', '3'], isShown: true},
        {name: 'opens for a reviewed report that was not opened from Home', backTo: undefined, reportIDs: [REPORT_ID, '2'], isShown: true},
    ])('$name', async ({backTo, reportIDs, isShown}) => {
        // Given a Home to-do review that the user hasn't finished
        await act(async () => {
            await Onyx.set(ONYXKEYS.RAM_ONLY_HOME_TODO_REVIEW, {searchKey: CONST.SEARCH.SEARCH_KEYS.SUBMIT, reportIDs});
        });

        // When the report is on screen
        await renderExplainer(backTo);

        // Then only a report that the review pages through waits, because no other report moves on by itself
        expect(!!screen.queryByText(TITLE)).toBe(isShown);
    });

    it.each([
        {name: 'the workspace is upgraded', update: () => Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {type: CONST.POLICY.TYPE.TEAM})},
        {name: 'the workspace is archived', update: () => Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {archivedDate: '2026-01-01'})},
        {name: 'workspace deletion is pending', update: () => Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE})},
        {name: 'the report is archived', update: () => Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${REPORT_ID}`, {private_isArchived: '2026-01-01 00:00:00'})},
    ])('closes without counting as seen when $name', async ({update}) => {
        // Given the open explainer
        await renderExplainer();
        expect(screen.getByText(TITLE)).toBeTruthy();

        // When the report becomes ineligible on another device
        await act(async () => {
            await update();
        });
        await waitForBatchedUpdatesWithAct();

        // Then no option can act on the report, and the user can still see the explainer another time
        expect(screen.queryByText(TITLE)).toBeNull();
        expect(dismissProductTraining).not.toHaveBeenCalled();
        expect(retractReport).not.toHaveBeenCalled();
    });

    it('closes with the report header and opens again with it', async () => {
        // Given the open explainer
        const {rerender} = render(<Explainer />);
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText(TITLE)).toBeTruthy();

        // When the header unmounts
        rerender(<Explainer isMounted={false} />);
        await waitForBatchedUpdatesWithAct();

        // Then the modal closes with it, because nothing is left to run the option
        expect(screen.queryByText(TITLE)).toBeNull();
        expect(dismissProductTraining).not.toHaveBeenCalled();

        // When the header mounts again
        rerender(<Explainer />);
        await waitForBatchedUpdatesWithAct();

        // Then the explainer is still due, because the user never answered it
        expect(screen.getByText(TITLE)).toBeTruthy();
    });

    it('only acknowledges when the user goes back', async () => {
        // Given the open explainer
        await renderExplainer();

        // When the user goes back
        await press('Go back');

        // Then it won't show again, and the report stays as submitted because no option was chosen
        expect(dismissProductTraining).toHaveBeenCalledWith(NAME, true);
        expect(retractReport).not.toHaveBeenCalled();
        expect(exportReportToPDF).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('retracts the report and asks for the picker when submitting to the employer', async () => {
        // Given the open explainer
        await renderExplainer();

        // When the user chooses their employer
        await press('Submit to my employer');

        // Then the report is retracted first, because a submitted report can't be sent to someone else
        expect(dismissProductTraining).toHaveBeenCalledWith(NAME, false);
        expect(retractReport).toHaveBeenCalledWith(expect.objectContaining({expenseReport: expect.objectContaining({reportID: REPORT_ID}), shouldOpenSubmitToPicker: true}));
    });

    it('opens the Collect upgrade without the report to approve', async () => {
        // Given the open explainer
        await renderExplainer();

        // When the user chooses to track expenses for themselves
        await press('Track expenses for myself');

        // Then the upgrade opens with a way back, but without the report ID that would make it approve the report
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_UPGRADE.getRoute(policy.id, CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvalSubmitReport.alias, 'r/716146'));
    });

    it('downloads the PDF without touching the report', async () => {
        // Given the open explainer
        await renderExplainer();

        // When the user chooses to share outside of Expensify
        await press('Share outside of Expensify');

        // Then only the PDF is generated, since the report is already submitted
        expect(openPDFDownload).toHaveBeenCalledTimes(1);
        expect(exportReportToPDF).toHaveBeenCalledWith({reportID: REPORT_ID});
        expect(retractReport).not.toHaveBeenCalled();
    });

    it('explains that the PDF needs a connection when offline', async () => {
        // Given the open explainer on a device with no connection
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
        });
        await renderExplainer();

        // When the user chooses to share outside of Expensify
        await press('Share outside of Expensify');

        // Then they are told so, because the server generates the PDF
        expect(showOfflineModal).toHaveBeenCalledTimes(1);
        expect(exportReportToPDF).not.toHaveBeenCalled();
    });
});

describe('useSubmitToEmployerAfterRetract', () => {
    const askForApprover = jest.fn();

    function RetractedReport({currentReport}: {currentReport: Report}) {
        useSubmitToEmployerAfterRetract({report: currentReport, onRetracted: askForApprover});
        return null;
    }

    it('waits until More closes and opens the picker only once', async () => {
        // Given More is open when the server confirms retraction
        askForApprover.mockClear();
        await Onyx.set(ONYXKEYS.RAM_ONLY_MODAL, {willAlertModalBecomeVisible: true, isPopover: true});
        await Onyx.set(ONYXKEYS.RAM_ONLY_SUBMIT_TO_EMPLOYER_REPORT_ID, REPORT_ID);
        render(<RetractedReport currentReport={{...report, stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN}} />);
        await waitForBatchedUpdatesWithAct();
        expect(askForApprover).not.toHaveBeenCalled();
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_SUBMIT_TO_EMPLOYER_REPORT_ID)).toBe(REPORT_ID);

        // When More starts closing, iOS still has a native modal on screen
        await act(async () => {
            await Onyx.set(ONYXKEYS.RAM_ONLY_MODAL, {willAlertModalBecomeVisible: false, isModalComponentVisible: true});
        });
        await waitForBatchedUpdatesWithAct();
        expect(askForApprover).not.toHaveBeenCalled();
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_SUBMIT_TO_EMPLOYER_REPORT_ID)).toBe(REPORT_ID);

        // When native dismissal finishes
        await act(async () => {
            await Onyx.set(ONYXKEYS.RAM_ONLY_MODAL, {willAlertModalBecomeVisible: false, isModalComponentVisible: false});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the picker opens and no request remains for a later menu dismissal
        expect(askForApprover).toHaveBeenCalledTimes(1);
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_SUBMIT_TO_EMPLOYER_REPORT_ID)).toBeUndefined();
    });

    it.each([
        {
            name: 'asks for the approver once the retracted report is open',
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            requestedReportID: REPORT_ID,
            expectedCalls: 1,
            expectedRequest: undefined,
        },
        {
            name: 'asks for the approver when the report is in the right-hand panel, as when opened from Search',
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            requestedReportID: REPORT_ID,
            modal: {isVisible: true, type: CONST.MODAL.MODAL_TYPE.RIGHT_DOCKED},
            expectedCalls: 1,
            expectedRequest: undefined,
        },
        {
            name: 'drops the request when the user has already submitted the report again',
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            requestedReportID: REPORT_ID,
            expectedCalls: 0,
            expectedRequest: undefined,
        },
        {
            name: 'ignores a request for another report',
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            requestedReportID: '2',
            expectedCalls: 0,
            expectedRequest: '2',
        },
    ])('$name', async ({stateNum, statusNum, requestedReportID, modal = {}, expectedCalls, expectedRequest}) => {
        // Given a confirmed retraction that asked for the submit-to picker
        askForApprover.mockClear();
        await act(async () => {
            await Onyx.set(ONYXKEYS.RAM_ONLY_MODAL, modal);
            await Onyx.set(ONYXKEYS.RAM_ONLY_SUBMIT_TO_EMPLOYER_REPORT_ID, requestedReportID);
        });

        // When the header of a report renders
        render(<RetractedReport currentReport={{...report, stateNum, statusNum}} />);
        await waitForBatchedUpdatesWithAct();

        // Then the picker opens at most once, and a request the user got ahead of can't open it later
        expect(askForApprover).toHaveBeenCalledTimes(expectedCalls);
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_SUBMIT_TO_EMPLOYER_REPORT_ID)).toBe(expectedRequest);
    });
});
