/* eslint-disable @typescript-eslint/naming-convention -- card lists are keyed by cardID */
import {act, render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import SetDefaultWorkspaceFlow from '@components/SetDefaultWorkspaceFlow';

import {getUpcomingHotelStaysForDefaultWorkspaceChange} from '@libs/actions/Travel';

import {setNameValuePair} from '@userActions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import {createRandomExpensifyCard} from '../utils/collections/card';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/actions/Travel', () => ({
    getUpcomingHotelStaysForDefaultWorkspaceChange: jest.fn(),
}));

jest.mock('@userActions/User', () => ({
    setNameValuePair: jest.fn(),
}));

jest.mock('@libs/actions/Modal', () => ({
    close: (callback: () => void) => callback(),
}));

const mockShowConfirmModal = jest.fn().mockResolvedValue({action: 'CONFIRM'});

jest.mock('@hooks/useConfirmModal', () => {
    return jest.fn().mockImplementation(() => ({
        showConfirmModal: mockShowConfirmModal,
    }));
});

const DEFAULT_POLICY_ID = 'AAAA1111BBBB2222';
const NEW_POLICY_ID = 'CCCC3333DDDD4444';
const answerKey = `${ONYXKEYS.COLLECTION.UPCOMING_HOTEL_STAYS_FOR_DEFAULT_WORKSPACE_CHANGE}${NEW_POLICY_ID}` as const;

const renderFlow = (onDismiss = jest.fn()) =>
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <SetDefaultWorkspaceFlow
                policyID={NEW_POLICY_ID}
                onDismiss={onDismiss}
            />
        </ComposeProviders>,
    );

/** Writes the count the server returns for the check the flow started */
const answerCheck = async (upcomingHotelStayCount?: number) => {
    const checkID = jest.mocked(getUpcomingHotelStaysForDefaultWorkspaceChange).mock.calls.at(0)?.at(1);
    await act(async () => {
        await Onyx.set(answerKey, {checkID, isLoading: false, upcomingHotelStayCount});
        await waitForBatchedUpdatesWithAct();
    });
};

describe('SetDefaultWorkspaceFlow', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, DEFAULT_POLICY_ID);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${DEFAULT_POLICY_ID}`, {id: DEFAULT_POLICY_ID, name: 'Travel Workspace'});
            await Onyx.set(ONYXKEYS.CARD_LIST, {
                '1': {...createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.OPEN}), nameValuePairs: {feedCountry: CONST.TRAVEL.PROGRAM_TRAVEL_US}},
            });
            await waitForBatchedUpdatesWithAct();
        });
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    it('checks the upcoming hotel stays once, however often it renders', async () => {
        // Given a traveler with an open Expensify Travel Card
        // When the flow renders again while its check is pending
        const {rerender} = renderFlow();
        await waitForBatchedUpdatesWithAct();
        rerender(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <SetDefaultWorkspaceFlow
                    policyID={NEW_POLICY_ID}
                    onDismiss={jest.fn()}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then only one check is sent, so a second tap can't show a second warning
        expect(getUpcomingHotelStaysForDefaultWorkspaceChange).toHaveBeenCalledTimes(1);
        expect(setNameValuePair).not.toHaveBeenCalled();
    });

    it('warns about the upcoming hotel stays before changing the default workspace', async () => {
        // Given the check finds 2 upcoming hotel stays on the card the change would deactivate
        renderFlow();
        await waitForBatchedUpdatesWithAct();

        // When the count lands
        await answerCheck(2);

        // Then the traveler is warned, and confirming changes the default workspace
        expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({title: 'Change default workspace?'}));
        expect(setNameValuePair).toHaveBeenCalledWith(ONYXKEYS.NVP_ACTIVE_POLICY_ID, NEW_POLICY_ID, DEFAULT_POLICY_ID);
    });

    it('changes the default workspace without a warning when no stay is affected', async () => {
        // Given the check finds no upcoming hotel stays
        const onDismiss = jest.fn();
        renderFlow(onDismiss);
        await waitForBatchedUpdatesWithAct();

        // When the count lands
        await answerCheck(0);

        // Then the default workspace changes with no warning
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(setNameValuePair).toHaveBeenCalledWith(ONYXKEYS.NVP_ACTIVE_POLICY_ID, NEW_POLICY_ID, DEFAULT_POLICY_ID);
        expect(onDismiss).toHaveBeenCalled();
    });

    it('warns about upcoming reservations when the check fails', async () => {
        // Given a check that fails, so no count lands
        renderFlow();
        await waitForBatchedUpdatesWithAct();

        // When the check finishes without a count
        await answerCheck();

        // Then the traveler still gets a warning, since the card may hold upcoming hotel stays
        expect(mockShowConfirmModal).toHaveBeenCalledWith(
            expect.objectContaining({
                prompt: 'Changing your default workspace deactivates your Expensify Travel Card from Travel Workspace. Upcoming hotel reservations booked with it may need to be rebooked with a different card to avoid cancellation.',
            }),
        );
        expect(setNameValuePair).toHaveBeenCalledWith(ONYXKEYS.NVP_ACTIVE_POLICY_ID, NEW_POLICY_ID, DEFAULT_POLICY_ID);
    });

    it('drops the change when another workspace became the default while it was checked', async () => {
        // Given another workspace became the default after this check started
        renderFlow();
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, 'EEEE5555FFFF6666');
            await waitForBatchedUpdatesWithAct();
        });

        // When this older check's count lands
        await answerCheck(0);

        // Then it doesn't overwrite the newer default workspace
        expect(setNameValuePair).not.toHaveBeenCalled();
    });
});
