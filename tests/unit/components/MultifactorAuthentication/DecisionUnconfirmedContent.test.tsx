import {act, fireEvent, screen, within} from '@testing-library/react-native';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type * as MfaRealUiMocks from 'tests/utils/mfa/realUi/mocks';

import Onyx from 'react-native-onyx';
import {
    MFA_TEST_ACCOUNT_ID,
    MFA_TEST_AUTH_METHOD,
    MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN,
    MFA_TEST_LOST_ANSWER_ERROR,
    MFA_TEST_SCENARIO_RESPONSE,
    MFA_TEST_SIGNED_CHALLENGE,
} from 'tests/utils/mfa/flowFixtures';
import renderMfaUi, {waitOutResendPause} from 'tests/utils/mfa/realUi/harness';
import {
    authorizeControl,
    cancelScenarioControl,
    executeScenarioActionControl,
    finalizeOutcomeControl,
    loadRegistrationStateControl,
    resetMfaUiMocks,
    validateDeviceControl,
} from 'tests/utils/mfa/realUi/mocks';
import {translateLocal} from 'tests/utils/TestHelper';
import waitForBatchedUpdatesWithAct from 'tests/utils/waitForBatchedUpdatesWithAct';

// The same mocks as the UI walk in `viewMatchesMachine.test.tsx`; see the comments there.
jest.mock('@hooks/useResponsiveLayout');
jest.mock('@libs/XStateInspector', () => ({__esModule: true, default: {inspect: undefined}}));
jest.mock('@components/MultifactorAuthentication/machine/mfaActors', () => jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').mfaActorsMock());
jest.mock('@components/MultifactorAuthentication/biometrics/captureRegistrationState', () =>
    jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').captureRegistrationStateMock(),
);
jest.mock('@components/RenderHTML', () => jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').renderHtmlMock());
jest.mock('@components/Modal/ReanimatedModal', () => jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').reanimatedModalMock());
jest.mock('@components/MultifactorAuthentication/useSyncMfaModalNavigatorWithHistory', () => jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').syncHistoryMock());
jest.mock('@libs/Navigation/Navigation', () => jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').navigationMock());
jest.mock('@libs/actions/User', () => jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').userActionsMock());

const TEST_ID = CONST.MULTIFACTOR_AUTHENTICATION.TEST_ID;
const LOST = {success: false, error: MFA_TEST_LOST_ANSWER_ERROR} as const;

const CARD_ORDER_PAYLOAD = {
    legalFirstName: 'Test',
    legalLastName: 'User',
    phoneNumber: '+15555555555',
    addressCity: 'London',
    addressStreet: '1 Test Street',
    addressStreet2: '',
    addressZip: 'SW1A 1AA',
    addressCountry: 'GB',
    addressProvince: '',
    dob: '1990-01-01',
    pin: '1234',
    cardID: '1',
};

async function settle(settleActor: () => void) {
    await act(async () => settleActor());
    await waitForBatchedUpdatesWithAct();
}

type StartScenario = (executeScenario: ReturnType<typeof renderMfaUi>['executeScenario']) => Promise<void>;

/** Runs a returning user's flow until the scenario action is out. */
async function sendScenarioAction(start: StartScenario) {
    const {executeScenario} = renderMfaUi();
    await waitForBatchedUpdatesWithAct();
    await act(async () => start(executeScenario));
    await waitForBatchedUpdatesWithAct();
    fireEvent(screen.getByTestId(TEST_ID.INITIAL_SCREEN), 'layout', {nativeEvent: {layout: {width: 1, height: 1, x: 0, y: 0}}});
    await waitForBatchedUpdatesWithAct();

    await settle(() => validateDeviceControl.resolve({success: true}));
    await settle(() => loadRegistrationStateControl.resolve({hasServerCredentials: true, hasLocalCredentials: true, hasEverAcceptedSoftPrompt: true}));
    await settle(() => authorizeControl.resolve({success: true, signedChallenge: MFA_TEST_SIGNED_CHALLENGE, authenticationMethod: MFA_TEST_AUTH_METHOD}));
}

/** Loses the scenario action's answer. A scenario that isn't idempotent opens the screen right away. */
async function loseAnswer(start: StartScenario) {
    await sendScenarioAction(start);
    await settle(() => executeScenarioActionControl.resolve(LOST));
}

/** An idempotent scenario re-sends a lost answer after a pause, and losing that one too opens the screen. */
async function openUnconfirmedScreenAfterResend(start: StartScenario) {
    await loseAnswer(start);
    await waitOutResendPause();
    await settle(() => executeScenarioActionControl.resolve(LOST));
}

describe('the MFA "couldn\'t confirm" screen', () => {
    beforeEach(async () => {
        resetMfaUiMocks();
        await act(async () => {
            await Onyx.clear();
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: MFA_TEST_ACCOUNT_ID});
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('says it is trying again while the re-sent request runs, then offers trying again for an idempotent scenario', async () => {
        // Given the scenario action is out and the prompt shows its usual title
        await sendScenarioAction((executeScenario) => executeScenario(CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.BIOMETRICS_TEST));
        const promptContent = within(screen.getByTestId('MultifactorAuthenticationPromptContent'));
        expect(promptContent.getByText(translateLocal('multifactorAuthentication.letsAuthenticateYou'))).toBeOnTheScreen();

        // When the action's answer is lost
        await settle(() => executeScenarioActionControl.resolve(LOST));

        // Then the title is replaced, not joined, by the retry message, during the pause before the re-send and after it
        expect(promptContent.getByText(translateLocal('multifactorAuthentication.unconfirmed.retrying'))).toBeOnTheScreen();
        expect(screen.queryByText(translateLocal('multifactorAuthentication.letsAuthenticateYou'))).not.toBeOnTheScreen();
        await waitOutResendPause();
        expect(promptContent.getByText(translateLocal('multifactorAuthentication.unconfirmed.retrying'))).toBeOnTheScreen();
        expect(screen.queryByText(translateLocal('multifactorAuthentication.letsAuthenticateYou'))).not.toBeOnTheScreen();

        // When the re-sent answer is lost too
        await settle(() => executeScenarioActionControl.resolve(LOST));

        // Then the screen says the result is unknown and offers trying again or cancelling
        expect(screen.getByTestId(TEST_ID.UNCONFIRMED_SCREEN)).toBeOnTheScreen();
        expect(screen.getByText(translateLocal('multifactorAuthentication.unconfirmed.title'))).toBeOnTheScreen();
        expect(screen.getByText(translateLocal('multifactorAuthentication.unconfirmed.retrySubtitle'))).toBeOnTheScreen();
        expect(screen.getByTestId(TEST_ID.UNCONFIRMED_RETRY_BUTTON)).toBeOnTheScreen();
        expect(screen.getByText(translateLocal('common.cancel'))).toBeOnTheScreen();
    });

    it("offers only acknowledging for a scenario that isn't idempotent", async () => {
        // When the card order's answer is lost
        await loseAnswer((executeScenario) => executeScenario(CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.SET_PIN_ORDER_CARD, CARD_ORDER_PAYLOAD));

        // Then nothing is re-sent, and the screen asks the user to check and offers no retry, since a second order could run next to the first one
        expect(screen.getByTestId(TEST_ID.UNCONFIRMED_SCREEN)).toBeOnTheScreen();
        expect(screen.getByText(translateLocal('multifactorAuthentication.unconfirmed.title'))).toBeOnTheScreen();
        expect(screen.getByText(translateLocal('multifactorAuthentication.unconfirmed.checkSubtitle'))).toBeOnTheScreen();
        expect(screen.queryByTestId(TEST_ID.UNCONFIRMED_RETRY_BUTTON)).not.toBeOnTheScreen();
        expect(screen.getByText(translateLocal('common.buttonConfirm'))).toBeOnTheScreen();
    });

    it("doesn't ask to try again when a confirmed cancel left no retry", async () => {
        // Given the user confirmed cancelling an approve that was already out
        await sendScenarioAction((executeScenario) => executeScenario(CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.AUTHORIZE_TRANSACTION, {transactionID: '1'}));
        fireEvent.press(screen.getByTestId(TEST_ID.MODAL_BACKDROP));
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByTestId(TEST_ID.CANCEL_DIALOG_CONFIRM_BUTTON));
        await waitForBatchedUpdatesWithAct();

        // When both the deny's and the approve's answers are lost
        await settle(() => cancelScenarioControl.resolve(MFA_TEST_LOST_ANSWER_ERROR));
        await settle(() => executeScenarioActionControl.resolve(LOST));

        // Then the screen offers no retry, so it can't tell the user to try again
        expect(screen.getByText(translateLocal('multifactorAuthentication.unconfirmed.title'))).toBeOnTheScreen();
        expect(screen.getByText(translateLocal('multifactorAuthentication.unconfirmed.checkSubtitle'))).toBeOnTheScreen();
        expect(screen.queryByText(translateLocal('multifactorAuthentication.unconfirmed.retrySubtitle'))).not.toBeOnTheScreen();
        expect(screen.queryByTestId(TEST_ID.UNCONFIRMED_RETRY_BUTTON)).not.toBeOnTheScreen();
        expect(screen.getByText(translateLocal('common.buttonConfirm'))).toBeOnTheScreen();
    });

    it('signs a fresh challenge and runs the action again when Try again is pressed', async () => {
        // Given the screen offers trying again
        await openUnconfirmedScreenAfterResend((executeScenario) => executeScenario(CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.BIOMETRICS_TEST));

        // When the user presses Try again
        fireEvent.press(screen.getByTestId(TEST_ID.UNCONFIRMED_RETRY_BUTTON));
        await waitForBatchedUpdatesWithAct();

        // Then the prompt is back and the flow signs again, which only a waiting authorize call can prove
        expect(screen.queryByTestId(TEST_ID.UNCONFIRMED_SCREEN)).not.toBeOnTheScreen();
        await settle(() => authorizeControl.resolve({success: true, signedChallenge: MFA_TEST_SIGNED_CHALLENGE, authenticationMethod: MFA_TEST_AUTH_METHOD}));

        // When the action sent with the fresh challenge succeeds
        await settle(() => executeScenarioActionControl.resolve({success: true, scenarioResponse: MFA_TEST_SCENARIO_RESPONSE}));
        await settle(() => finalizeOutcomeControl.resolve(MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN));

        // Then the flow ends on the success screen
        expect(screen.getByTestId(TEST_ID.OUTCOME_SCREEN)).toBeOnTheScreen();
        expect(screen.getByText(translateLocal('multifactorAuthentication.biometricsTest.authenticationSuccessful'))).toBeOnTheScreen();
    });

    it('ends the flow without an outcome screen when Cancel is pressed', async () => {
        // Given the screen is up
        await openUnconfirmedScreenAfterResend((executeScenario) => executeScenario(CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.BIOMETRICS_TEST));

        // When the user presses Cancel
        fireEvent.press(screen.getByTestId(TEST_ID.UNCONFIRMED_CLOSE_BUTTON));
        await waitForBatchedUpdatesWithAct();

        // Then the flow finalizes its outcome, which only a waiting finalize call can prove, and shows no outcome screen
        await settle(() => finalizeOutcomeControl.resolve(MFA_TEST_FINALIZE_OUTCOME_SHOW_SCREEN));
        expect(screen.queryByTestId(TEST_ID.OUTCOME_SCREEN)).not.toBeOnTheScreen();
    });
});
