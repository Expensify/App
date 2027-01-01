import {act, fireEvent, render, screen} from '@testing-library/react-native';

import useNetworkWithOfflineStatus from '@hooks/useNetworkWithOfflineStatus';

import {reportFraudulentTransaction} from '@libs/actions/MultifactorAuthentication';
import Navigation from '@libs/Navigation/Navigation';

import ReviewTransactionPage from '@pages/MultifactorAuthentication/ReviewTransactionPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';
import waitForBatchedUpdatesWithAct from 'tests/utils/waitForBatchedUpdatesWithAct';

const TRANSACTION_ID = '123';
const BACK_BUTTON = 'back-button';
const CONFIRM_BUTTON = 'confirm-report';
const TRANSACTION_CONTENT = 'transaction-content';
const RECOGNIZED_BUTTON = 'recognized-button';
const UNRECOGNIZED_BUTTON = 'unrecognized-button';
const FROZEN_CARD_OUTCOME = 'frozen-card-outcome';

type PressableProps = {testID: string; accessibilityRole: 'button'; onPress?: () => void; disabled?: boolean};

type ReactNativeMock = {Pressable: React.ComponentType<PressableProps>; View: React.ComponentType<{testID: string}>};

type CancelConfirmModalProps = {isVisible: boolean; onConfirm: () => void};

type ActionButtonProps = {onPress: () => void; isDisabled?: boolean};

let lastCancelConfirmModalProps: CancelConfirmModalProps | undefined;

jest.mock('@hooks/useNetworkWithOfflineStatus', () => jest.fn());
jest.mock('@hooks/useBeforeRemove', () => jest.fn());
jest.mock('@libs/Navigation/Navigation', () => ({closeRHPFlow: jest.fn()}));
jest.mock('@libs/actions/MultifactorAuthentication', () => ({reportFraudulentTransaction: jest.fn()}));
jest.mock('@components/MultifactorAuthentication/Context', () => ({useMultifactorAuthentication: () => ({executeScenario: jest.fn()})}));
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@pages/MultifactorAuthentication/AuthorizeTransactionPage/AuthorizeTransactionContent', () => {
    const {View} = jest.requireActual<ReactNativeMock>('react-native');
    return () => <View testID="transaction-content" />;
});
jest.mock('@pages/MultifactorAuthentication/AuthorizeTransactionPage/AuthorizeTransactionActions', () => {
    const {Pressable} = jest.requireActual<ReactNativeMock>('react-native');
    function Actions({children}: {children: React.ReactNode}) {
        return children;
    }
    Actions.AuthorizeButton = ({onPress, isDisabled}: ActionButtonProps) => (
        <Pressable
            testID="recognized-button"
            accessibilityRole="button"
            onPress={onPress}
            disabled={isDisabled}
        />
    );
    Actions.DenyButton = ({onPress, isDisabled}: ActionButtonProps) => (
        <Pressable
            testID="unrecognized-button"
            accessibilityRole="button"
            onPress={onPress}
            disabled={isDisabled}
        />
    );
    return Actions;
});
jest.mock('@pages/MultifactorAuthentication/ReviewTransactionPage/FrozenCardOutcomeScreen', () => {
    const {View} = jest.requireActual<ReactNativeMock>('react-native');
    return () => <View testID="frozen-card-outcome" />;
});
jest.mock('@components/Header', () => {
    const {Pressable} = jest.requireActual<ReactNativeMock>('react-native');
    function Header({children}: {children: React.ReactNode}) {
        return children;
    }
    Header.BackButton = ({onPress}: {onPress: () => void}) => (
        <Pressable
            testID="back-button"
            accessibilityRole="button"
            onPress={onPress}
        />
    );
    Header.Title = () => null;
    return Header;
});
jest.mock('@components/MultifactorAuthentication/components/Modals', () => {
    const {Pressable} = jest.requireActual<ReactNativeMock>('react-native');
    const mockModal = (props: CancelConfirmModalProps) => {
        lastCancelConfirmModalProps = props;
        return props.isVisible ? (
            <Pressable
                testID="confirm-report"
                accessibilityRole="button"
                onPress={props.onConfirm}
            />
        ) : null;
    };
    return {FreezeCardCancelConfirmModal: mockModal, TerminateCardCancelConfirmModal: mockModal};
});

function setOffline(isOffline: boolean) {
    jest.mocked(useNetworkWithOfflineStatus).mockReturnValue({isOffline, lastOfflineAt: {current: undefined}, lastOnlineAt: {current: undefined}});
}

// The page reads only the route's transaction, so the navigation props are left out.
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
const pageProps = {route: {params: {transactionID: TRANSACTION_ID}}} as unknown as React.ComponentProps<typeof ReviewTransactionPage>;

function renderPage() {
    return render(<ReviewTransactionPage {...pageProps} />);
}

describe('ReviewTransactionPage', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        lastCancelConfirmModalProps = undefined;
        setOffline(false);
        jest.mocked(reportFraudulentTransaction).mockResolvedValue({
            httpStatusCode: 200,
            reason: CONST.MULTIFACTOR_AUTHENTICATION.REASON.FLOW_OUTCOMES.FRAUD_REPORTED,
            message: undefined,
            isCardTerminated: false,
        });
        await act(async () => {
            await Onyx.clear();
            await Onyx.merge(ONYXKEYS.TRANSACTIONS_PENDING_FRAUD_REVIEW, {[TRANSACTION_ID]: {transactionID: TRANSACTION_ID}});
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('reports fraud when the user confirms leaving the review online', async () => {
        // Given the cancel modal is open
        renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByTestId(BACK_BUTTON));

        // When the user confirms
        fireEvent.press(screen.getByTestId(CONFIRM_BUTTON));
        await waitForBatchedUpdatesWithAct();

        // Then the report is sent and the page stays open to tell the user their card is frozen
        expect(reportFraudulentTransaction).toHaveBeenCalledWith({transactionID: TRANSACTION_ID, card: undefined, shouldTerminateCard: false});
        expect(screen.getByTestId(FROZEN_CARD_OUTCOME)).toBeOnTheScreen();
        expect(Navigation.closeRHPFlow).not.toHaveBeenCalled();
    });

    it('keeps the transaction on screen and disables both answers offline', async () => {
        // Given the review is open online
        const {rerender} = renderPage();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByTestId(RECOGNIZED_BUTTON)).toBeEnabled();
        expect(screen.getByTestId(UNRECOGNIZED_BUTTON)).toBeEnabled();

        // When the device goes offline
        setOffline(true);
        rerender(<ReviewTransactionPage {...pageProps} />);

        // Then the transaction is still readable, but neither answer can be given
        expect(screen.getByTestId(TRANSACTION_CONTENT)).toBeOnTheScreen();
        expect(screen.getByTestId(RECOGNIZED_BUTTON)).toBeDisabled();
        expect(screen.getByTestId(UNRECOGNIZED_BUTTON)).toBeDisabled();
    });

    it.each([
        {outcome: 'freeze', willTerminateIfNotRecognized: false},
        {outcome: 'terminate', willTerminateIfNotRecognized: true},
    ])('hides the cancel modal that warns about a card $outcome when the device goes offline, because the report it promises cannot be sent', async ({willTerminateIfNotRecognized}) => {
        // Given the cancel modal is open
        await act(async () => {
            await Onyx.merge(ONYXKEYS.TRANSACTIONS_PENDING_FRAUD_REVIEW, {[TRANSACTION_ID]: {willTerminateIfNotRecognized}});
        });
        const {rerender} = renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByTestId(BACK_BUTTON));
        expect(screen.getByTestId(CONFIRM_BUTTON)).toBeOnTheScreen();

        // When the device goes offline
        setOffline(true);
        rerender(<ReviewTransactionPage {...pageProps} />);

        // Then the modal is gone
        expect(screen.queryByTestId(CONFIRM_BUTTON)).not.toBeOnTheScreen();

        // When a confirm still lands, e.g. a tap that was on its way
        act(() => lastCancelConfirmModalProps?.onConfirm());

        // Then the review closes without an answer, so no report marks the transaction as handled and the review comes back once online
        expect(reportFraudulentTransaction).not.toHaveBeenCalled();
        expect(Navigation.closeRHPFlow).toHaveBeenCalledTimes(1);
    });
});
