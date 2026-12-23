import {act, render, screen} from '@testing-library/react-native';

import useConciergeAskState from '@hooks/useConciergeAskState';
import useIsFinancialReportOrExpenseThread from '@hooks/useIsFinancialReportOrExpenseThread';

import ReportKeyboardAvoidingView from '@pages/inbox/report/ReportKeyboardAvoidingView';

import ONYXKEYS from '@src/ONYXKEYS';

import {useIsFocused} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const REPORT_ID = '1';
const CHAT_STATE = {shouldShowWelcome: false, shouldCenterWelcomeWithComposer: false, isHistoryExpanded: false, hasUnreadMessageFromOthers: false};

jest.mock('@react-navigation/native', () => ({...jest.requireActual<Record<string, unknown>>('@react-navigation/native'), useIsFocused: jest.fn(() => true)}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useIsFinancialReportOrExpenseThread', () => jest.fn(() => false));
jest.mock('@hooks/useConciergeAskState', () => jest.fn(() => ({shouldShowWelcome: false})));

async function renderReport() {
    render(<ReportKeyboardAvoidingView reportID={REPORT_ID}>{null}</ReportKeyboardAvoidingView>);
    await waitForBatchedUpdatesWithAct();
}

describe('ReportKeyboardAvoidingView', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    afterEach(async () => {
        jest.mocked(useIsFinancialReportOrExpenseThread).mockReturnValue(false);
        jest.mocked(useConciergeAskState).mockReturnValue(CHAT_STATE);
        jest.mocked(useIsFocused).mockReturnValue(true);
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('moves a chat in one piece', async () => {
        // Given a chat, whose newest messages and composer sit at the bottom
        // When it renders
        await renderReport();

        // Then it moves with the keyboard, so its messages are not laid out again on every frame
        expect(screen.UNSAFE_getByProps({behavior: 'translate-with-padding'})).toBeTruthy();
    });

    it('ignores the keyboard while another screen covers the report', async () => {
        // Given a report under another screen, whose keyboard is not for this report
        jest.mocked(useIsFocused).mockReturnValue(false);

        // When it renders
        await renderReport();

        // Then it does not follow the keyboard, so a report the user cannot see is not moved
        expect(screen.UNSAFE_getByProps({behavior: 'translate-with-padding', enabled: false})).toBeTruthy();
    });

    it('resizes an expense report', async () => {
        // Given an expense report, which scrolls the field being edited to the middle of the space that is left
        jest.mocked(useIsFinancialReportOrExpenseThread).mockReturnValue(true);

        // When it renders
        await renderReport();

        // Then it shrinks on every frame, so the field can follow the space that is left
        expect(screen.UNSAFE_getByProps({behavior: 'padding'})).toBeTruthy();
    });

    it('resizes the Concierge welcome screen', async () => {
        // Given the welcome screen, which is centered in the space that is left
        jest.mocked(useConciergeAskState).mockReturnValue({...CHAT_STATE, shouldShowWelcome: true});

        // When it renders
        await renderReport();

        // Then it shrinks on every frame, because moving it by the full keyboard height would overshoot its new center
        expect(screen.UNSAFE_getByProps({behavior: 'padding'})).toBeTruthy();
    });

    it('resizes a chat with a full-size composer', async () => {
        // Given a composer that fills the screen, whose text starts at the top
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${REPORT_ID}`, true);

        // When it renders
        await renderReport();

        // Then it shrinks from below, because moving it would push the first lines under the header
        expect(screen.UNSAFE_getByProps({behavior: 'padding'})).toBeTruthy();
    });
});
