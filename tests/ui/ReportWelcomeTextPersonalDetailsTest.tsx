import {act, render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ReportWelcomeText from '@components/ReportWelcomeText';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React, {Profiler} from 'react';
import Onyx from 'react-native-onyx';

import {createRandomReport} from '../utils/collections/reports';
import {mergePersonalDetailsList, setPersonalDetailsList} from '../utils/PersonalDetailsTestUtils';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/Navigation/Navigation');
jest.mock('@components/RenderHTML', () => () => null);
jest.mock('@hooks/useScreenBoundDynamicRoute', () => () => (path: string) => path);

const CURRENT_USER_ACCOUNT_ID = 1;
const FRIEND_ACCOUNT_ID = 11;
const STRANGER_ACCOUNT_ID = 99;
const onRender = jest.fn();

function renderWelcomeText() {
    const report = {
        ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.GROUP),
        participants: {[CURRENT_USER_ACCOUNT_ID]: {notificationPreference: 'always' as const}, [FRIEND_ACCOUNT_ID]: {notificationPreference: 'always' as const}},
    };
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <Profiler
                id="ReportWelcomeText"
                onRender={onRender}
            >
                <ReportWelcomeText
                    report={report}
                    policy={undefined}
                />
            </Profiler>
        </ComposeProviders>,
    );
}

describe('ReportWelcomeText personal details subscription', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.DEFAULT);
    });

    beforeEach(async () => {
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'me@test.com'});
        await setPersonalDetailsList({
            [CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: 'me@test.com', displayName: 'Me'},
            [FRIEND_ACCOUNT_ID]: {accountID: FRIEND_ACCOUNT_ID, login: 'friend@test.com', displayName: 'Friend'},
            [STRANGER_ACCOUNT_ID]: {accountID: STRANGER_ACCOUNT_ID, login: 'stranger@test.com', displayName: 'Stranger'},
        });
        onRender.mockClear();
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('does not re-render when the profile of someone outside the chat changes', async () => {
        // Given a welcome message that reads only the chat participants, because those are the only names it shows
        renderWelcomeText();
        await waitForBatchedUpdatesWithAct();
        const commitsBeforeWrite = onRender.mock.calls.length;

        // When someone who is not in the chat is renamed, as happens constantly on large accounts
        await act(async () => {
            await mergePersonalDetailsList({[STRANGER_ACCOUNT_ID]: {displayName: 'Renamed stranger'}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the message does not commit again, because an unrelated profile must not wake up every chat that is open
        expect(onRender.mock.calls.length).toBe(commitsBeforeWrite);
    });

    it('re-renders when the profile of a chat participant changes', async () => {
        // Given a welcome message that reads the chat participants, so the narrowed subscription must still reach them
        renderWelcomeText();
        await waitForBatchedUpdatesWithAct();

        // When someone outside the chat is renamed first, so this render is proven to stay quiet for unrelated profiles
        await act(async () => {
            await mergePersonalDetailsList({[STRANGER_ACCOUNT_ID]: {displayName: 'Renamed stranger'}});
        });
        await waitForBatchedUpdatesWithAct();
        const commitsBeforeParticipantWrite = onRender.mock.calls.length;

        // And then a participant is changed, which the message only hears through its narrowed subscription
        await act(async () => {
            await mergePersonalDetailsList({[FRIEND_ACCOUNT_ID]: {displayName: 'Renamed friend'}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the participant's write causes a commit, so the unrelated write above cannot be the source of it
        expect(onRender.mock.calls.length).toBeGreaterThan(commitsBeforeParticipantWrite);
    });
});
