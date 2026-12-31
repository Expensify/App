import {act, fireEvent, render, screen, within} from '@testing-library/react-native';

import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import ScrollView from '@components/ScrollView';

import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {MoneyRequestNavigatorParamList} from '@libs/Navigation/types';

import RejectExpenseReportPage from '@pages/RejectExpenseReportPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Report} from '@src/types/onyx';

import type {StyleProp, ViewStyle} from 'react-native';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import {StyleSheet} from 'react-native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const REPORT_ID = '3646885945156113';
const SUBMITTER_ACCOUNT_ID = 155;
const APPROVER_ACCOUNT_ID = 156;
const LONG_REASON = 'The receipt does not match the expense. '.repeat(50).trim();

// Other tests of this page mock the form and the auto-grow container. This one renders both, and mocks only the request and the navigation after it.
const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
const goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});

const Stack = createPlatformStackNavigator<MoneyRequestNavigatorParamList>();

async function renderRejectReportPage() {
    render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
            <PortalProvider>
                <NavigationContainer ref={navigationRef}>
                    <Stack.Navigator initialRouteName={SCREENS.MONEY_REQUEST.REPORT_REJECT}>
                        <Stack.Screen
                            name={SCREENS.MONEY_REQUEST.REPORT_REJECT}
                            component={RejectExpenseReportPage}
                            initialParams={{reportID: REPORT_ID}}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
}

function getReasonInput() {
    return screen.getByLabelText(translateLocal('iou.rejectReport.rejectReason'));
}

async function pressRejectReport() {
    fireEvent.press(screen.getByRole('button', {name: translateLocal('iou.rejectReport.title', {count: 1})}));
    await waitForBatchedUpdatesWithAct();
}

function isViewStyleProp(value: unknown): value is StyleProp<ViewStyle> {
    return typeof value === 'object';
}

/** Gives the auto-grow container a slot of this height, as a layout pass does on a device, and returns the height the reason field takes from it. */
function layoutSlotAndGetFieldHeight(slotHeight: number) {
    const container = within(screen.UNSAFE_getByType(AutoGrowHeightInputContainer));
    fireEvent(container.UNSAFE_getByType(ScrollView), 'layout', {nativeEvent: {layout: {width: 300, height: slotHeight}}});
    // The field's height is on the pressable around the input. The input inside it is clipped to that height.
    const style: unknown = container.UNSAFE_getByType(PressableWithoutFeedback).props.style;
    if (!isViewStyleProp(style)) {
        throw new Error('The reason field has no style');
    }
    return Number(StyleSheet.flatten(style)?.height);
}

describe('Reject report reason with the real form', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.NVP_PREFERRED_LOCALE]: CONST.LOCALES.EN,
                [ONYXKEYS.SESSION]: {accountID: APPROVER_ACCOUNT_ID, email: 'approver@test.com'},
                [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const]: createMock<Report>({
                    reportID: REPORT_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    ownerAccountID: SUBMITTER_ACCOUNT_ID,
                    managerID: APPROVER_ACCOUNT_ID,
                    policyID: 'A',
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                }),
            });
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('saves the reason the approver typed', async () => {
        // Given an approver on the Reject report page of a submitted report
        await renderRejectReportPage();

        // When they type a reason on two lines and reject the report
        fireEvent.changeText(getReasonInput(), 'Missing receipt\nWrong category');
        await waitForBatchedUpdatesWithAct();
        await pressRejectReport();

        // Then the request carries the whole reason, because the submitter only learns what to fix from it
        expect(apiWriteSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.REJECT_EXPENSE_REPORT,
            expect.objectContaining({reportID: REPORT_ID, targetAccountID: SUBMITTER_ACCOUNT_ID, comment: 'Missing receipt<br />Wrong category'}),
            expect.anything(),
        );
        // And the page closes
        expect(goBackSpy).toHaveBeenCalledTimes(1);
    });

    it('asks for a reason instead of rejecting without one', async () => {
        // Given an approver who has not typed a reason
        await renderRejectReportPage();

        // When they try to reject the report
        await pressRejectReport();

        // Then the field shows that it is required, and nothing is sent, because a rejection needs a reason
        expect(screen.getAllByText(translateLocal('common.error.fieldRequired')).length).toBeGreaterThan(0);
        expect(apiWriteSpy).not.toHaveBeenCalledWith(WRITE_COMMANDS.REJECT_EXPENSE_REPORT, expect.anything(), expect.anything());
        expect(goBackSpy).not.toHaveBeenCalled();
    });

    it('grows a long reason into the space the panel gives it', async () => {
        // Given an approver who typed a reason that needs more space than the panel has. Jest does not lay out text, so the height it needs is reported here.
        await renderRejectReportPage();
        fireEvent.changeText(getReasonInput(), LONG_REASON);
        await waitForBatchedUpdatesWithAct();
        fireEvent(screen.getByText(LONG_REASON, {includeHiddenElements: true}), 'layout', {nativeEvent: {layout: {width: 280, height: 1000}}});

        // When the panel first has 420px for the field, and then 600px
        const fieldHeight = layoutSlotAndGetFieldHeight(420);
        const tallerFieldHeight = layoutSlotAndGetFieldHeight(600);

        // Then the field gets all of the extra 180px, because the reason and the measured space both reach the real input through the real form
        expect(tallerFieldHeight - fieldHeight).toBe(180);
    });
});
