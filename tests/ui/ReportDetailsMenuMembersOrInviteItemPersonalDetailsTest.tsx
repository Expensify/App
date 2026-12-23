import {act, render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import ReportDetailsMenuMembersOrInviteItem from '@pages/DynamicReportDetailsPage/ReportDetailsMenuMembersOrInviteItem';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React, {Profiler} from 'react';
import Onyx from 'react-native-onyx';

import {createRandomReport} from '../utils/collections/reports';
import {mergePersonalDetailsList, setPersonalDetailsList} from '../utils/PersonalDetailsTestUtils';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/Navigation/Navigation');

const REPORT_ID = '1';
const FIRST_MEMBER_ACCOUNT_ID = 11;
const SECOND_MEMBER_ACCOUNT_ID = 12;
const STRANGER_ACCOUNT_ID = 99;
const onRender = jest.fn();

function renderItem() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <Profiler
                id="ReportDetailsMenuMembersOrInviteItem"
                onRender={onRender}
            >
                <ReportDetailsMenuMembersOrInviteItem reportID={REPORT_ID} />
            </Profiler>
        </ComposeProviders>,
    );
}

describe('ReportDetailsMenuMembersOrInviteItem personal details subscription', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.DEFAULT);
    });

    beforeEach(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
            ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.GROUP),
            reportID: REPORT_ID,
            participants: {[FIRST_MEMBER_ACCOUNT_ID]: {notificationPreference: 'always'}, [SECOND_MEMBER_ACCOUNT_ID]: {notificationPreference: 'always'}},
        });
        await setPersonalDetailsList({
            [FIRST_MEMBER_ACCOUNT_ID]: {accountID: FIRST_MEMBER_ACCOUNT_ID, login: 'first@test.com', displayName: 'First'},
            [SECOND_MEMBER_ACCOUNT_ID]: {accountID: SECOND_MEMBER_ACCOUNT_ID, login: 'second@test.com', displayName: 'Second'},
            [STRANGER_ACCOUNT_ID]: {accountID: STRANGER_ACCOUNT_ID, login: 'stranger@test.com', displayName: 'Stranger'},
        });
        onRender.mockClear();
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('does not re-render when the profile of someone outside the report changes', async () => {
        // Given a members item that reads only the report participants, because those are the only profiles it counts
        renderItem();
        await waitForBatchedUpdatesWithAct();
        const commitsBeforeWrite = onRender.mock.calls.length;

        // When someone who is not in the report is renamed, as happens constantly on large accounts
        await act(async () => {
            await mergePersonalDetailsList({[STRANGER_ACCOUNT_ID]: {displayName: 'Renamed stranger'}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the item does not commit again, because an unrelated profile must not wake up the report details page
        expect(onRender.mock.calls.length).toBe(commitsBeforeWrite);
    });

    it('re-renders when the profile of a report participant changes', async () => {
        // Given a members item that reads the report participants, so the narrowed subscription must still reach them
        renderItem();
        await waitForBatchedUpdatesWithAct();

        // When someone outside the report is renamed first, so this render is proven to stay quiet for unrelated profiles
        await act(async () => {
            await mergePersonalDetailsList({[STRANGER_ACCOUNT_ID]: {displayName: 'Renamed stranger'}});
        });
        await waitForBatchedUpdatesWithAct();
        const commitsBeforeParticipantWrite = onRender.mock.calls.length;

        // And then a participant is changed, which the item only hears through its narrowed subscription
        await act(async () => {
            await mergePersonalDetailsList({[FIRST_MEMBER_ACCOUNT_ID]: {displayName: 'Renamed first'}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the participant's write causes a commit, so the unrelated write above cannot be the source of it
        expect(onRender.mock.calls.length).toBeGreaterThan(commitsBeforeParticipantWrite);
    });
});
