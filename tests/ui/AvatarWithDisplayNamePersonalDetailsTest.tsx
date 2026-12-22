import {act, render} from '@testing-library/react-native';

import AvatarWithDisplayName from '@components/AvatarWithDisplayName';
import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React, {Profiler} from 'react';
import Onyx from 'react-native-onyx';

import {createRandomReport} from '../utils/collections/reports';
import {mergePersonalDetailsList, setPersonalDetailsList} from '../utils/PersonalDetailsTestUtils';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/Navigation/Navigation');
jest.mock('@components/Avatar/connected/ReportAvatar', () => () => null);
jest.mock('@components/ParentNavigationSubtitle', () => () => null);

const OWNER_ACCOUNT_ID = 11;
const MANAGER_ACCOUNT_ID = 12;
const STRANGER_ACCOUNT_ID = 99;
const onRender = jest.fn();

function renderHeader() {
    const report = {...createRandomReport(1, undefined), ownerAccountID: OWNER_ACCOUNT_ID, managerID: MANAGER_ACCOUNT_ID, type: CONST.REPORT.TYPE.EXPENSE};
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <Profiler
                id="AvatarWithDisplayName"
                onRender={onRender}
            >
                <AvatarWithDisplayName report={report} />
            </Profiler>
        </ComposeProviders>,
    );
}

describe('AvatarWithDisplayName personal details subscription', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.DEFAULT);
    });

    beforeEach(async () => {
        await setPersonalDetailsList({
            [OWNER_ACCOUNT_ID]: {accountID: OWNER_ACCOUNT_ID, login: 'owner@test.com', displayName: 'Owner'},
            [MANAGER_ACCOUNT_ID]: {accountID: MANAGER_ACCOUNT_ID, login: 'manager@test.com', displayName: 'Manager'},
            [STRANGER_ACCOUNT_ID]: {accountID: STRANGER_ACCOUNT_ID, login: 'stranger@test.com', displayName: 'Stranger'},
        });
        onRender.mockClear();
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('does not re-render when the profile of someone the header does not show changes', async () => {
        // Given a header that reads only the owner and the manager, because those are the only profiles it needs
        renderHeader();
        await waitForBatchedUpdatesWithAct();
        const commitsBeforeWrite = onRender.mock.calls.length;

        // When someone the header does not show is renamed, as happens constantly on large accounts
        await act(async () => {
            await mergePersonalDetailsList({[STRANGER_ACCOUNT_ID]: {displayName: 'Renamed stranger'}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the header does not commit again, because an unrelated profile must not wake up every header on the page
        expect(onRender.mock.calls.length).toBe(commitsBeforeWrite);
    });

    it.each([
        ['report owner', OWNER_ACCOUNT_ID, {displayName: 'Renamed owner'}],
        ['report manager', MANAGER_ACCOUNT_ID, {login: 'renamed.manager@test.com'}],
    ])('re-renders when the %s profile changes', async (_label, shownAccountID, change) => {
        // Given a header that reads the owner and the manager, so the narrowed subscription must still reach both profiles
        renderHeader();
        await waitForBatchedUpdatesWithAct();
        const commitsBeforeStrangerWrite = onRender.mock.calls.length;

        // When someone the header does not show is renamed first, so this render is proven to stay quiet for unrelated profiles
        await act(async () => {
            await mergePersonalDetailsList({[STRANGER_ACCOUNT_ID]: {displayName: 'Renamed stranger'}});
        });
        await waitForBatchedUpdatesWithAct();
        const commitsBeforeShownWrite = onRender.mock.calls.length;

        // And then a person the header does read is changed, which it only hears through its narrowed subscription
        await act(async () => {
            await mergePersonalDetailsList({[shownAccountID]: change});
        });
        await waitForBatchedUpdatesWithAct();

        // Then only the shown person's write causes a commit, so the extra render cannot come from background noise
        expect(commitsBeforeShownWrite).toBe(commitsBeforeStrangerWrite);
        expect(onRender.mock.calls.length).toBeGreaterThan(commitsBeforeShownWrite);
    });
});
