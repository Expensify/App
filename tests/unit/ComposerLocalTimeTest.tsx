import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import ComposerContainer from '@pages/inbox/report/ReportActionCompose/ComposerContainer';
import ComposerLocalTime from '@pages/inbox/report/ReportActionCompose/ComposerLocalTime';
import ComposerProvider from '@pages/inbox/report/ReportActionCompose/ComposerProvider';
import ComposerSendButton from '@pages/inbox/report/ReportActionCompose/ComposerSendButton';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetailsList, Report} from '@src/types/onyx';

import React, {Profiler} from 'react';
import Onyx from 'react-native-onyx';

import {mergePersonalDetailsList} from '../utils/PersonalDetailsTestUtils';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const CURRENT_USER_ACCOUNT_ID = 1;
const RECIPIENT_ACCOUNT_ID = 2;
const REPORT_ID = '1';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useRoute: () => ({name: 'Report', key: 'test-report', params: {reportID: '1'}}),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => ({accountID: CURRENT_USER_ACCOUNT_ID}),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
}));

function buildReport(participantAccountIDs: number[]): Report {
    const participants: Report['participants'] = {};
    for (const id of participantAccountIDs) {
        participants[id] = {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS};
    }
    return {
        reportID: REPORT_ID,
        type: CONST.REPORT.TYPE.CHAT,
        participants,
    } as Report;
}

function renderWithProviders(component: React.ReactElement, reportID: string) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <ComposerProvider reportID={reportID}>{component}</ComposerProvider>
        </ComposeProviders>,
    );
}

describe('ComposerLocalTime', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('ignores message activity but updates the composer when chat creation is pending', async () => {
        // Given a mounted composer with no pending changes
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const;
        await Onyx.set(reportKey, buildReport([CURRENT_USER_ACCOUNT_ID, RECIPIENT_ACCOUNT_ID]));
        const onContainerRender = jest.fn();
        const onLocalTimeRender = jest.fn();
        renderWithProviders(
            <>
                <Profiler
                    id="container"
                    onRender={onContainerRender}
                >
                    <ComposerContainer />
                </Profiler>
                <Profiler
                    id="localTime"
                    onRender={onLocalTimeRender}
                >
                    <ComposerLocalTime />
                </Profiler>
            </>,
            REPORT_ID,
        );
        await act(waitForBatchedUpdates);
        onContainerRender.mockClear();
        onLocalTimeRender.mockClear();

        // When the latest message and read time change without affecting the recipient
        await act(async () => {
            await Onyx.merge(reportKey, {lastMessageText: 'Hello', lastReadTime: '2026-01-01 12:00:00.000'});
            await waitForBatchedUpdates();
        });

        // Then neither the container nor the local time needs to render again
        expect(onContainerRender).not.toHaveBeenCalled();
        expect(onLocalTimeRender).not.toHaveBeenCalled();

        // When the chat is waiting to sync
        await act(async () => {
            await Onyx.merge(reportKey, {pendingFields: {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}});
            await waitForBatchedUpdates();
        });

        // Then the composer updates its offline feedback
        expect(onContainerRender).toHaveBeenCalled();
    });

    it('renders local time for a non-agent participant', async () => {
        const report = buildReport([CURRENT_USER_ACCOUNT_ID, RECIPIENT_ACCOUNT_ID]);
        const personalDetails: PersonalDetailsList = {
            [RECIPIENT_ACCOUNT_ID]: {
                accountID: RECIPIENT_ACCOUNT_ID,
                login: 'normaluser@expensify.com',
                displayName: 'Normal User',
                firstName: 'Normal',
                validated: true,
                timezone: {automatic: true, selected: 'America/New_York'},
            },
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await mergePersonalDetailsList(personalDetails);
        await waitForBatchedUpdates();

        renderWithProviders(<ComposerLocalTime />, REPORT_ID);

        await waitForBatchedUpdates();

        // ParticipantLocalTime renders a text with the participant's name and local time
        expect(screen.getByText(/Normal/)).toBeTruthy();
    });

    it('returns null when the composer is full size', async () => {
        const report = buildReport([CURRENT_USER_ACCOUNT_ID, RECIPIENT_ACCOUNT_ID]);
        const personalDetails: PersonalDetailsList = {
            [RECIPIENT_ACCOUNT_ID]: {
                accountID: RECIPIENT_ACCOUNT_ID,
                login: 'normaluser@expensify.com',
                displayName: 'Normal User',
                firstName: 'Normal',
                validated: true,
                timezone: {automatic: true, selected: 'America/New_York'},
            },
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await mergePersonalDetailsList(personalDetails);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${REPORT_ID}`, true);
        await waitForBatchedUpdates();

        const {toJSON} = renderWithProviders(<ComposerLocalTime />, REPORT_ID);

        await waitForBatchedUpdates();

        expect(toJSON()).toBeNull();
    });

    it('returns null for an agent participant', async () => {
        const report = buildReport([CURRENT_USER_ACCOUNT_ID, RECIPIENT_ACCOUNT_ID]);
        const personalDetails: PersonalDetailsList = {
            [RECIPIENT_ACCOUNT_ID]: {
                accountID: RECIPIENT_ACCOUNT_ID,
                login: 'testbot_999@expensify.ai',
                displayName: 'Agent 999',
                firstName: 'Agent',
                isCustomAgent: true,
                validated: true,
                timezone: {automatic: true, selected: 'America/New_York'},
            },
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await mergePersonalDetailsList(personalDetails);
        await waitForBatchedUpdates();

        const {toJSON} = renderWithProviders(<ComposerLocalTime />, REPORT_ID);

        await waitForBatchedUpdates();

        // Component should render nothing for custom agents.
        expect(toJSON()).toBeNull();
    });
    it('exposes the empty composer Send button as disabled', async () => {
        // Given an empty composer with the actual Send component and its children
        renderWithProviders(<ComposerSendButton />, REPORT_ID);
        // When pending provider updates settle
        await waitForBatchedUpdates();
        // Then the accessible button must expose its disabled state
        expect(screen.getByRole('button', {name: 'Send'})).toBeDisabled();
    });
});
