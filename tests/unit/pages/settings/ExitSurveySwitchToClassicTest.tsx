import {fireEvent, render, screen} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useKeyboardShortcut from '@hooks/useKeyboardShortcut';

import DynamicExitSurveyConfirmPage from '@pages/settings/ExitSurvey/DynamicExitSurveyConfirmPage';
import DynamicExitSurveyReasonPage from '@pages/settings/ExitSurvey/DynamicExitSurveyReasonPage';

import {switchToOldDot} from '@userActions/ExitSurvey';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {TryNewDot} from '@src/types/onyx';

import type {ReactNode} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@userActions/ExitSurvey', () => ({...jest.requireActual<Record<string, unknown>>('@userActions/ExitSurvey'), switchToOldDot: jest.fn(() => 'request')}));
jest.mock('@hooks/useKeyboardShortcut', () => jest.fn());
jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => 'settings'));
jest.mock('@hooks/useAutoFocusInput', () => jest.fn(() => ({inputCallbackRef: jest.fn()})));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => jest.fn(() => null));
jest.mock('@components/Form/FormProvider', () => jest.fn(() => null));

const SWITCH_BUTTON = 'exitSurvey.goToExpensifyClassic';
const LOCKED_ACCOUNT = createMock<TryNewDot>({classicRedirect: {dismissed: false, isLockedToNewDot: true}});
const UNLOCKED_ACCOUNT = createMock<TryNewDot>({classicRedirect: {dismissed: false, isLockedToNewDot: false}});

async function renderPage(Page: React.ComponentType, tryNewDot: TryNewDot) {
    await Onyx.multiSet({
        [ONYXKEYS.IS_LOADING_APP]: false,
        [ONYXKEYS.NVP_TRY_NEW_DOT]: tryNewDot,
        [ONYXKEYS.FORMS.EXIT_SURVEY_RESPONSE_FORM_DRAFT]: {response: 'Too many clicks'},
    });
    render(
        <OnyxListItemProvider>
            <Page />
        </OnyxListItemProvider>,
    );
    await waitForBatchedUpdatesWithAct();
}

/** Whether the reason page listens to Ctrl+Enter, which submits the survey without the button */
function isSubmitShortcutActive() {
    return jest.mocked(useKeyboardShortcut).mock.calls.findLast(([shortcut]) => shortcut === CONST.KEYBOARD_SHORTCUTS.CTRL_ENTER)?.[2]?.isActive;
}

describe('Exit survey switch to Classic', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        jest.clearAllMocks();
    });

    it.each([
        ['confirm', DynamicExitSurveyConfirmPage],
        ['reason', DynamicExitSurveyReasonPage],
    ])('does not let a locked account switch from the %s page', async (_, Page) => {
        // Given an account locked to New Expensify that opened the page by URL
        await renderPage(Page, LOCKED_ACCOUNT);

        // When it presses the switch button
        const button = screen.getByRole('button', {name: SWITCH_BUTTON});
        fireEvent.press(button);

        // Then the button is disabled and no switch is sent
        expect(button).toBeDisabled();
        expect(switchToOldDot).not.toHaveBeenCalled();
    });

    it.each([
        ['confirm', DynamicExitSurveyConfirmPage],
        ['reason', DynamicExitSurveyReasonPage],
    ])('lets an account that is not locked switch from the %s page', async (_, Page) => {
        // Given an account that may go back to Classic
        await renderPage(Page, UNLOCKED_ACCOUNT);

        // When it presses the switch button
        fireEvent.press(screen.getByRole('button', {name: SWITCH_BUTTON}));
        await waitForBatchedUpdatesWithAct();

        // Then the switch is sent
        expect(switchToOldDot).toHaveBeenCalledTimes(1);
    });

    it('turns off the Ctrl+Enter shortcut on the reason page for a locked account only', async () => {
        // Given an account locked to New Expensify, which could submit the survey with the shortcut even though the button is disabled
        // When it opens the reason page
        await renderPage(DynamicExitSurveyReasonPage, LOCKED_ACCOUNT);

        // Then the shortcut is off, because it would send the switch that the button blocks
        expect(isSubmitShortcutActive()).toBe(false);

        // Given an account that may go back to Classic
        // When it opens the reason page
        await renderPage(DynamicExitSurveyReasonPage, UNLOCKED_ACCOUNT);

        // Then the shortcut still submits the survey, because only accounts that can't switch should lose it
        expect(isSubmitShortcutActive()).toBe(true);
    });
});
