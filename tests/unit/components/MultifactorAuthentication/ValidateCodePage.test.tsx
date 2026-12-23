import {act, fireEvent, screen, within} from '@testing-library/react-native';

import * as ResponsiveLayout from '@hooks/useResponsiveLayout';

import {setForceOffline} from '@libs/NetworkState';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type * as MfaRealUiMocks from 'tests/utils/mfa/realUi/mocks';

import Onyx from 'react-native-onyx';
import createInitEvent, {MFA_TEST_ACCOUNT_ID, MFA_TEST_VALIDATE_CODE} from 'tests/utils/mfa/flowFixtures';
import renderMfaUi from 'tests/utils/mfa/realUi/harness';
import {loadRegistrationStateControl, resetMfaUiMocks, validateDeviceControl} from 'tests/utils/mfa/realUi/mocks';
import {translateLocal} from 'tests/utils/TestHelper';
import waitForBatchedUpdatesWithAct from 'tests/utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useResponsiveLayout');
jest.mock('@libs/XStateInspector', () => ({__esModule: true, default: {inspect: undefined}}));

jest.mock('@components/MultifactorAuthentication/machine/mfaActors', () => jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').mfaActorsMock());
jest.mock('@components/RenderHTML', () => jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').renderHtmlMock());
jest.mock('@components/ValidateCodeCountdown', () => jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').validateCodeCountdownMock());
jest.mock('@components/MultifactorAuthentication/useSyncMfaModalNavigatorWithHistory', () => jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').syncHistoryMock());
jest.mock('@libs/Navigation/Navigation', () => jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').navigationMock());
jest.mock('@libs/actions/User', () => jest.requireActual<typeof MfaRealUiMocks>('tests/utils/mfa/realUi/mocks').userActionsMock());

const TEST_ID = CONST.MULTIFACTOR_AUTHENTICATION.TEST_ID;

describe('MultifactorAuthenticationValidateCodePage', () => {
    beforeEach(async () => {
        resetMfaUiMocks();
        await act(async () => {
            await Onyx.clear();
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: MFA_TEST_ACCOUNT_ID});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {requiresTwoFactorAuth: true});
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await act(async () => setForceOffline(false));
        jest.restoreAllMocks();
        jest.clearAllMocks();
    });

    async function openValidateCodePage() {
        const {executeScenario} = renderMfaUi();
        await waitForBatchedUpdatesWithAct();

        const initEvent = createInitEvent();
        await act(async () => executeScenario(initEvent.scenarioName, initEvent.payload));
        await waitForBatchedUpdatesWithAct();
        fireEvent(screen.getByTestId(TEST_ID.INITIAL_SCREEN), 'layout', {
            nativeEvent: {layout: {width: 1, height: 1, x: 0, y: 0}},
        });
        await waitForBatchedUpdatesWithAct();

        await act(async () => validateDeviceControl.resolve({success: true}));
        await waitForBatchedUpdatesWithAct();
        await act(async () => loadRegistrationStateControl.resolve({hasServerCredentials: false, hasLocalCredentials: false, hasEverAcceptedSoftPrompt: false}));
        await waitForBatchedUpdatesWithAct();
    }

    it('puts the submit button in a loading state while the registration challenge request is pending', async () => {
        await openValidateCodePage();

        const submitButton = screen.getByTestId(TEST_ID.VALIDATE_CODE_SUBMIT_BUTTON);
        const submitButtonText = within(submitButton).getByText(translateLocal('common.verify'));
        expect(submitButton).toBeEnabled();
        expect(submitButtonText).toBeVisible();

        fireEvent.changeText(screen.getByTestId(TEST_ID.VALIDATE_CODE_INPUT), MFA_TEST_VALIDATE_CODE);
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(submitButton);
        await waitForBatchedUpdatesWithAct();

        expect(submitButton).toBeDisabled();
        expect(submitButtonText).not.toBeVisible();
    });

    it('says the device is offline once, with the indicator while the form is usable and the offline view once a code is held', async () => {
        // Given the form on a narrow layout, where the screen shows its own offline indicator
        jest.spyOn(ResponsiveLayout, 'default').mockReturnValue({...ResponsiveLayout.default(), shouldUseNarrowLayout: true, isSmallScreenWidth: true});
        await openValidateCodePage();

        // When the device goes offline
        await act(async () => setForceOffline(true));
        await waitForBatchedUpdatesWithAct();

        // Then the form stays usable and the indicator says why resending is off
        expect(screen.getByTestId(TEST_ID.VALIDATE_CODE_INPUT)).toBeOnTheScreen();
        expect(screen.queryByText(translateLocal('common.thisFeatureRequiresInternet'))).not.toBeOnTheScreen();
        expect(screen.getAllByText(translateLocal('common.youAppearToBeOffline'))).toHaveLength(1);

        // When a code is completed, which submits it the same as Verify or Enter
        fireEvent.changeText(screen.getByTestId(TEST_ID.VALIDATE_CODE_INPUT), MFA_TEST_VALIDATE_CODE);
        await waitForBatchedUpdatesWithAct();

        // Then the offline view takes over and the indicator doesn't repeat it
        expect(screen.getByText(translateLocal('common.thisFeatureRequiresInternet'))).toBeOnTheScreen();
        expect(screen.getAllByText(translateLocal('common.youAppearToBeOffline'))).toHaveLength(1);
    });
});
