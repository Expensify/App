import {act, render} from '@testing-library/react-native';

import ReportTitleUpdateGrowl from '@components/ReportTitleUpdateGrowl';

import {updateReportName} from '@libs/actions/Report';
import * as API from '@libs/API';
import Growl from '@libs/Growl';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/Growl', () => ({success: jest.fn(), error: jest.fn()}));

describe('inline title save notifications', () => {
    const writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it.each([true, false])('waits for the server result before showing a toast (success: %s)', async (didSucceed) => {
        // Given the global observer, which survives closing Details, and a queued inline rename
        render(<ReportTitleUpdateGrowl />);
        updateReportName('1', 'New title', 'Original', true);
        const updates = writeSpy.mock.calls.at(-1)?.[2];

        // When the request has only been persisted/optimistically applied (including while offline)
        await act(async () => {
            await Onyx.update(updates?.optimisticData ?? []);
        });
        expect(Growl.success).not.toHaveBeenCalled();
        expect(Growl.error).not.toHaveBeenCalled();

        // Then only a server-selected completion payload produces the corresponding toast
        await act(async () => {
            await Onyx.update((didSucceed ? updates?.successData : updates?.failureData) ?? []);
        });
        await waitForBatchedUpdatesWithAct();
        expect(didSucceed ? Growl.success : Growl.error).toHaveBeenCalledTimes(1);
        expect(didSucceed ? Growl.error : Growl.success).not.toHaveBeenCalled();
    });

    it('does not add notifications to existing rename entry points', () => {
        // Given a rename initiated by the shared field editor
        updateReportName('1', 'New title', 'Original');

        // When examining its queued completion data
        const updates = writeSpy.mock.calls.at(-1)?.[2];

        // Then it contains only the existing report updates, without the new toast signal
        expect(updates?.successData).not.toEqual(expect.arrayContaining([expect.objectContaining({key: ONYXKEYS.RAM_ONLY_REPORT_TITLE_UPDATE_RESULTS})]));
        expect(updates?.failureData).not.toEqual(expect.arrayContaining([expect.objectContaining({key: ONYXKEYS.RAM_ONLY_REPORT_TITLE_UPDATE_RESULTS})]));
    });
});
