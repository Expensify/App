import {cleanup, fireEvent, render, screen} from '@testing-library/react-native';

import Text from '@components/Text';

import {reportFraudulentTransaction} from '@libs/actions/MultifactorAuthentication';
import Navigation from '@libs/Navigation/Navigation';

import ReviewTransactionPage from '@pages/MultifactorAuthentication/ReviewTransactionPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import type {ComponentProps} from 'react';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type ReportResult = Awaited<ReturnType<typeof reportFraudulentTransaction>>;
type PageProps = ComponentProps<typeof ReviewTransactionPage>;

const TRANSACTION_ID = '123';

const mockExecuteScenario = jest.fn();

function mockTouchable(testID: string, onPress: () => void) {
    const {Pressable} = jest.requireActual<Record<string, React.FC<Record<string, unknown>>>>('react-native');
    return (
        <Pressable
            testID={testID}
            accessibilityRole="button"
            onPress={onPress}
        />
    );
}

function mockLabel(label: string) {
    return <Text>{label}</Text>;
}

function mockOutcome(label: string, actionTestID: string, onAction: () => void) {
    return (
        <View>
            {mockLabel(label)}
            {mockTouchable(actionTestID, onAction)}
        </View>
    );
}
const CARD_ID = 456;

jest.mock('@libs/actions/MultifactorAuthentication', () => ({
    reportFraudulentTransaction: jest.fn(),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {navigate: jest.fn(), closeRHPFlow: jest.fn()},
}));

jest.mock('@components/MultifactorAuthentication/Context', () => ({
    useMultifactorAuthentication: () => ({executeScenario: mockExecuteScenario}),
}));

jest.mock('@hooks/useBeforeRemove', () => jest.fn());

jest.mock('@hooks/useNetworkWithOfflineStatus', () => () => ({isOffline: false}));

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key}),
}));

jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/BlockingViews/FullPageOfflineBlockingView',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@pages/MultifactorAuthentication/AuthorizeTransactionPage/AuthorizeTransactionContent', () => () => null);

jest.mock('@components/Header', () => {
    function MockHeader({children}: {children: React.ReactNode}) {
        return children;
    }
    MockHeader.BackButton = ({onPress}: {onPress: () => void}) => mockTouchable('back', onPress);
    MockHeader.Title = () => null;
    return MockHeader;
});

jest.mock('@pages/MultifactorAuthentication/AuthorizeTransactionPage/AuthorizeTransactionActions', () => {
    const MockActions = ({children}: {children: React.ReactNode}) => children;
    MockActions.AuthorizeButton = ({onPress}: {onPress: () => void}) => mockTouchable('recognized', onPress);
    MockActions.DenyButton = ({onPress}: {onPress: () => void}) => mockTouchable('not-recognized', onPress);
    return MockActions;
});

jest.mock('@components/MultifactorAuthentication/components/Modals', () => {
    const mockModal =
        (testID: string) =>
        ({isVisible, onConfirm}: {isVisible: boolean; onConfirm: () => void}) =>
            isVisible ? mockTouchable(testID, onConfirm) : null;
    return {FreezeCardCancelConfirmModal: mockModal('confirm-freeze'), TerminateCardCancelConfirmModal: mockModal('confirm-terminate')};
});

jest.mock('@components/MultifactorAuthentication/config/scenarios/AuthorizeTransaction', () => ({
    AlreadyReviewedFailureScreen: () => mockLabel('already-reviewed-outcome'),
    DeniedTransactionServerFailureScreen: () => mockLabel('server-failure-outcome'),
}));

jest.mock(
    '@pages/MultifactorAuthentication/ReviewTransactionPage/FrozenCardOutcomeScreen',
    () =>
        ({onUnfreezePress}: {onUnfreezePress?: () => void}) =>
            onUnfreezePress ? mockOutcome('frozen-outcome', 'unfreeze', onUnfreezePress) : mockLabel('frozen-outcome'),
);

jest.mock(
    '@pages/MultifactorAuthentication/ReviewTransactionPage/TerminatedCardOutcomeScreen',
    () =>
        ({onCardDetailsPress}: {onCardDetailsPress: () => void}) =>
            mockOutcome('terminated-outcome', 'card-details', onCardDetailsPress),
);

function renderPage() {
    render(<ReviewTransactionPage {...createMock<PageProps>({route: {params: {transactionID: TRANSACTION_ID}}})} />);
}

function mockReportResult(reason: ReportResult['reason'], isCardTerminated = false) {
    jest.mocked(reportFraudulentTransaction).mockResolvedValue(createMock<ReportResult>({reason, httpStatusCode: 200, isCardTerminated}));
}

describe('ReviewTransactionPage', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        await Onyx.merge(ONYXKEYS.TRANSACTIONS_PENDING_FRAUD_REVIEW, {
            [TRANSACTION_ID]: {transactionID: TRANSACTION_ID, created: '2026-11-09 10:00:00', lastFourPAN: '1234', amount: 4000, currency: 'USD', merchant: 'Amazon', cardID: CARD_ID},
        });

        // Start every test with fresh mock calls
        jest.clearAllMocks();
    });

    afterEach(async () => {
        cleanup();
        await Onyx.clear();
    });

    it('shows the frozen card outcome and opens the card page after a successful report', async () => {
        // Given the server freezes the card
        mockReportResult(CONST.MULTIFACTOR_AUTHENTICATION.REASON.FLOW_OUTCOMES.FRAUD_REPORTED);
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the cardholder says they don't recognize the transaction and then taps unfreeze
        fireEvent.press(screen.getByTestId('not-recognized'));
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByTestId('unfreeze'));

        // Then they saw the frozen result and land on the page of the card that was frozen
        expect(Navigation.closeRHPFlow).toHaveBeenCalled();
        expect(jest.mocked(Navigation.navigate).mock.calls.at(0)?.at(0)).toContain(String(CARD_ID));
    });

    it('hides unfreeze on the frozen card outcome when the review has no card', async () => {
        // Given a review without a card ID, so there is no card page to open
        await Onyx.merge(ONYXKEYS.TRANSACTIONS_PENDING_FRAUD_REVIEW, {[TRANSACTION_ID]: {cardID: null}});
        mockReportResult(CONST.MULTIFACTOR_AUTHENTICATION.REASON.FLOW_OUTCOMES.FRAUD_REPORTED);
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the cardholder says they don't recognize the transaction
        fireEvent.press(screen.getByTestId('not-recognized'));
        await waitForBatchedUpdatesWithAct();

        // Then the frozen result shows without an unfreeze button that would only close the screen
        expect(screen.getByText('frozen-outcome')).toBeOnTheScreen();
        expect(screen.queryByTestId('unfreeze')).toBeNull();
    });

    it('hides unfreeze on the frozen card outcome when the card was suspended but not frozen', async () => {
        // Given the card was suspended by the system, so the server won't freeze it and unfreezing would fail
        await Onyx.merge(ONYXKEYS.CARD_LIST, {[CARD_ID]: {cardID: CARD_ID, state: CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED}});
        mockReportResult(CONST.MULTIFACTOR_AUTHENTICATION.REASON.FLOW_OUTCOMES.FRAUD_REPORTED);
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the cardholder says they don't recognize the transaction
        fireEvent.press(screen.getByTestId('not-recognized'));
        await waitForBatchedUpdatesWithAct();

        // Then the frozen result shows without an unfreeze button that would only lead to an error
        expect(screen.getByText('frozen-outcome')).toBeOnTheScreen();
        expect(screen.queryByTestId('unfreeze')).toBeNull();
    });

    it('shows the already reviewed outcome when another device answered first', async () => {
        // Given the transaction was already reviewed on another device
        mockReportResult(CONST.MULTIFACTOR_AUTHENTICATION.REASON.CLIENT_ERRORS.ALREADY_REVIEWED);
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the cardholder reports the transaction
        fireEvent.press(screen.getByTestId('not-recognized'));
        await waitForBatchedUpdatesWithAct();

        // Then they are told it was handled elsewhere instead of seeing a frozen card
        expect(screen.getByText('already-reviewed-outcome')).toBeOnTheScreen();
    });

    it('shows the server failure outcome when the report fails', async () => {
        // Given the server rejects the report
        mockReportResult(CONST.MULTIFACTOR_AUTHENTICATION.REASON.SERVER_ERRORS.UNRECOGNIZED);
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the cardholder reports the transaction
        fireEvent.press(screen.getByTestId('not-recognized'));
        await waitForBatchedUpdatesWithAct();

        // Then they see that something went wrong instead of a frozen card
        expect(screen.getByText('server-failure-outcome')).toBeOnTheScreen();
    });

    it('reports fraud without waiting and shows the frozen card when the cardholder backs out', async () => {
        // Given the review screen is open and the report never finishes
        jest.mocked(reportFraudulentTransaction).mockReturnValue(new Promise(() => {}));
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the cardholder taps back and confirms the drawer
        fireEvent.press(screen.getByTestId('back'));
        fireEvent.press(screen.getByTestId('confirm-freeze'));

        // Then the fraud report is sent and the frozen result shows right away
        expect(reportFraudulentTransaction).toHaveBeenCalledWith({transactionID: TRANSACTION_ID, shouldTerminateCard: false});
        expect(screen.getByText('frozen-outcome')).toBeOnTheScreen();
    });

    it('does not send a second report when backing out while the first one is in flight', async () => {
        // Given the cardholder already tapped "No, it wasn't me" and the report has not finished yet
        jest.mocked(reportFraudulentTransaction).mockReturnValue(new Promise(() => {}));
        renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByTestId('not-recognized'));

        // When they back out and confirm the drawer
        fireEvent.press(screen.getByTestId('back'));
        fireEvent.press(screen.getByTestId('confirm-freeze'));

        // Then only the first report is sent
        expect(reportFraudulentTransaction).toHaveBeenCalledTimes(1);
    });

    it('starts the MFA flow when the cardholder recognizes the transaction', async () => {
        // Given the review screen is open
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the cardholder says they recognize the transaction
        fireEvent.press(screen.getByTestId('recognized'));

        // Then the review is handed to the MFA scenario that signs the answer, and nothing is reported as fraud
        expect(mockExecuteScenario).toHaveBeenCalledWith(CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.REVIEW_FRAUD_TRANSACTION, {transactionID: TRANSACTION_ID});
        expect(reportFraudulentTransaction).not.toHaveBeenCalled();
    });

    it('keeps the screen open while the report is in flight and the server already removed the review', async () => {
        // Given the report is in flight
        jest.mocked(reportFraudulentTransaction).mockReturnValue(new Promise(() => {}));
        renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByTestId('not-recognized'));

        // When the server removes the review from the queue before the report resolves
        await Onyx.merge(ONYXKEYS.TRANSACTIONS_PENDING_FRAUD_REVIEW, {[TRANSACTION_ID]: null});
        await waitForBatchedUpdatesWithAct();

        // Then the screen stays to show the outcome, instead of closing as if another device answered
        expect(Navigation.closeRHPFlow).not.toHaveBeenCalled();
    });

    it('shows the terminated card outcome and opens the wallet when the server terminates the card', async () => {
        // Given the server terminates the card because of an earlier fraud report
        mockReportResult(CONST.MULTIFACTOR_AUTHENTICATION.REASON.FLOW_OUTCOMES.FRAUD_REPORTED, true);
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the cardholder reports the transaction and then taps the card details button
        fireEvent.press(screen.getByTestId('not-recognized'));
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByTestId('card-details'));

        // Then they land in the wallet, since a terminated card has no card page anymore
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_WALLET);
    });

    it('warns about termination and shows the terminated card when backing out with the flag set', async () => {
        // Given the server says this report would terminate the open card
        await Onyx.merge(ONYXKEYS.TRANSACTIONS_PENDING_FRAUD_REVIEW, {[TRANSACTION_ID]: {willTerminateIfNotRecognized: true}});
        await Onyx.merge(ONYXKEYS.CARD_LIST, {[CARD_ID]: {cardID: CARD_ID, state: CONST.EXPENSIFY_CARD.STATE.OPEN}});
        mockReportResult(CONST.MULTIFACTOR_AUTHENTICATION.REASON.FLOW_OUTCOMES.FRAUD_REPORTED, true);
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the cardholder taps back and confirms the drawer
        fireEvent.press(screen.getByTestId('back'));
        fireEvent.press(screen.getByTestId('confirm-terminate'));

        // Then the terminate drawer was used, the card is passed on to be terminated locally, and the terminated result shows right away
        expect(reportFraudulentTransaction).toHaveBeenCalledWith({transactionID: TRANSACTION_ID, card: expect.objectContaining({cardID: CARD_ID}), shouldTerminateCard: true});
        expect(screen.getByText('terminated-outcome')).toBeOnTheScreen();
    });

    it('switches to the frozen card when the server froze instead of terminating after a back-out', async () => {
        // Given the flag said the card gets terminated, but the 24h window ends before the drawer is confirmed
        await Onyx.merge(ONYXKEYS.TRANSACTIONS_PENDING_FRAUD_REVIEW, {[TRANSACTION_ID]: {willTerminateIfNotRecognized: true}});
        mockReportResult(CONST.MULTIFACTOR_AUTHENTICATION.REASON.FLOW_OUTCOMES.FRAUD_REPORTED, false);
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the cardholder backs out and the server only freezes the card
        fireEvent.press(screen.getByTestId('back'));
        fireEvent.press(screen.getByTestId('confirm-terminate'));
        await waitForBatchedUpdatesWithAct();

        // Then the screen shows the frozen card, since the card wasn't terminated
        expect(screen.getByText('frozen-outcome')).toBeOnTheScreen();
        expect(screen.queryByText('terminated-outcome')).not.toBeOnTheScreen();
    });

    it('switches to the terminated card when the server terminated after a back-out', async () => {
        // Given the flag was not set, but the server terminates the card
        mockReportResult(CONST.MULTIFACTOR_AUTHENTICATION.REASON.FLOW_OUTCOMES.FRAUD_REPORTED, true);
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the cardholder backs out
        fireEvent.press(screen.getByTestId('back'));
        fireEvent.press(screen.getByTestId('confirm-freeze'));
        await waitForBatchedUpdatesWithAct();

        // Then the screen shows the terminated card instead of the frozen one
        expect(screen.getByText('terminated-outcome')).toBeOnTheScreen();
    });
});
