import {act, fireEvent, render, screen} from '@testing-library/react-native';

import PayViaABADownloadModal from '@components/PayViaABADownloadModal';

import HttpsError from '@libs/Errors/HttpsError';
import MissingStoragePermissionError from '@libs/Errors/MissingStoragePermissionError';
import {showGeneralErrorAlert, showPermissionErrorAlert} from '@libs/fileDownload/FileUtils';
import saveTextFile from '@libs/saveTextFile';
import showFileSavedAlert from '@libs/saveTextFile/showFileSavedAlert';

import type {ABAFile, PayViaABAResult} from '@userActions/IOU/PayMoneyRequest';

import CONST from '@src/CONST';

import React from 'react';

jest.mock('@components/ActivityIndicator', () => jest.fn(() => null));
jest.mock('@components/Modal', () => jest.fn(({children}: {children: React.ReactNode}) => children));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@libs/saveTextFile', () => jest.fn(() => Promise.resolve()));
jest.mock('@libs/saveTextFile/showFileSavedAlert', () => jest.fn());
jest.mock('@libs/fileDownload/FileUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/fileDownload/FileUtils'),
    showGeneralErrorAlert: jest.fn(),
    showPermissionErrorAlert: jest.fn(),
}));

const abaFile: ABAFile = {fileName: 'ABA_Report_123.aba', content: 'ABA file'};
const payViaABAResult: PayViaABAResult = {abaFile, skippedReportIDs: {}};

function renderModal(abaFileRequest: Promise<PayViaABAResult>) {
    render(
        <PayViaABADownloadModal
            abaFileRequest={abaFileRequest}
            getDownloadFailedMessage={(error) => `Failed: ${error?.message ?? 'unknown'}`}
            closeModal={jest.fn()}
            resolveModal={jest.fn()}
        />,
    );
}

describe('PayViaABADownloadModal', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('saves the ABA file once it is ready, and again when the user asks for it', async () => {
        // Given an ABA file that is still being generated
        const {promise, resolve} = Promise.withResolvers<PayViaABAResult>();
        renderModal(promise);

        // Then the user is asked to wait and can't close the modal
        expect(screen.getByText('iou.waitForABAFile')).toBeOnTheScreen();
        expect(screen.queryByText('common.cancel')).not.toBeOnTheScreen();

        // When the file arrives
        await act(async () => resolve(payViaABAResult));

        // Then it's saved straight away and the user is told to upload it to their bank
        expect(screen.getByText('iou.successABAFile')).toBeOnTheScreen();
        expect(saveTextFile).toHaveBeenCalledTimes(1);
        expect(saveTextFile).toHaveBeenCalledWith(abaFile);

        // When the user presses Download, e.g. because the automatic download didn't work
        fireEvent.press(screen.getByText('common.download'));

        // Then it's saved again from the file already in hand, since asking for it again would pay the reports again
        expect(saveTextFile).toHaveBeenCalledTimes(2);
    });

    it('ignores Download while the ABA file is still being saved', async () => {
        // Given an ABA file whose automatic save hasn't finished yet
        const {promise: savePromise, resolve: finishSave} = Promise.withResolvers<void>();
        jest.mocked(saveTextFile).mockReturnValueOnce(savePromise);
        const {promise, resolve} = Promise.withResolvers<PayViaABAResult>();
        renderModal(promise);
        await act(async () => resolve(payViaABAResult));
        expect(saveTextFile).toHaveBeenCalledTimes(1);

        // When the user presses Download before it finishes
        fireEvent.press(screen.getByText('common.download'));

        // Then nothing else is saved, since both saves would use the same cache file and one could delete it under the other
        expect(saveTextFile).toHaveBeenCalledTimes(1);

        // When the first save finishes and the user presses Download again
        await act(async () => finishSave());
        fireEvent.press(screen.getByText('common.download'));

        // Then the file is saved again
        expect(saveTextFile).toHaveBeenCalledTimes(2);
    });

    it('confirms the ABA file was saved', async () => {
        // Given an ABA file that is still being generated
        const {promise, resolve} = Promise.withResolvers<PayViaABAResult>();
        renderModal(promise);

        // When it arrives and is saved
        await act(async () => resolve(payViaABAResult));

        // Then the user is told it was saved, since Android gives no feedback of its own
        expect(showFileSavedAlert).toHaveBeenCalledTimes(1);
        expect(showGeneralErrorAlert).not.toHaveBeenCalled();
    });

    it.each([
        ['asks the user to allow access to storage when the app has no permission to save the ABA file', new MissingStoragePermissionError('No permission'), showPermissionErrorAlert],
        ['tells the user when the ABA file could not be saved for any other reason', new Error('Disk full'), showGeneralErrorAlert],
    ])('%s', async (_, error, expectedAlert) => {
        // Given an ABA file that is still being generated, and a save that will fail
        jest.mocked(saveTextFile).mockRejectedValueOnce(error);
        const {promise, resolve} = Promise.withResolvers<PayViaABAResult>();
        renderModal(promise);

        // When the file arrives and the save fails
        await act(async () => resolve(payViaABAResult));

        // Then the user sees the alert for that failure instead of nothing happening
        expect(expectedAlert).toHaveBeenCalledTimes(1);
        expect(showFileSavedAlert).not.toHaveBeenCalled();
    });

    it('tells the user when some submitters have no AUD bank account, so their reports were left out of the file', async () => {
        // Given an ABA file that is still being generated
        const {promise, resolve} = Promise.withResolvers<PayViaABAResult>();
        renderModal(promise);

        // When it arrives without a report whose submitter has no AUD bank account
        await act(async () => resolve({abaFile, skippedReportIDs: {[CONST.ABA_SKIPPED_REPORT_REASON.MISSING_DEPOSIT_ACCOUNT]: ['456']}}));

        // Then the file is still saved for the reports it pays, and the user is asked to get the other submitters to add a bank account, with a link to those reports
        expect(saveTextFile).toHaveBeenCalledWith(abaFile);
        expect(screen.getByText('iou.successABAFile')).toBeOnTheScreen();
        expect(screen.getByText('iou.submittersMissingABADepositAccount', {exact: false})).toBeOnTheScreen();
        expect(screen.getByText('common.viewReports')).toBeOnTheScreen();
    });

    it('tells the user when some reports had nothing to pay, alongside any submitters without an AUD bank account', async () => {
        // Given an ABA file that is still being generated
        const {promise, resolve} = Promise.withResolvers<PayViaABAResult>();
        renderModal(promise);

        // When it arrives without one report whose submitter has no AUD bank account and another with nothing to pay
        await act(async () =>
            resolve({
                abaFile,
                skippedReportIDs: {[CONST.ABA_SKIPPED_REPORT_REASON.MISSING_DEPOSIT_ACCOUNT]: ['456'], [CONST.ABA_SKIPPED_REPORT_REASON.NOTHING_TO_PAY]: ['789']},
            }),
        );

        // Then the user is told about both, so they know why each report was left out of the file, and only the reports missing a deposit account are linked since those are the ones the admin can act on
        expect(screen.getByText('iou.submittersMissingABADepositAccount', {exact: false})).toBeOnTheScreen();
        expect(screen.getByText('iou.reportsWithNothingToPayViaABA')).toBeOnTheScreen();
        expect(screen.getAllByText('common.viewReports')).toHaveLength(1);
    });

    it("still tells the user about reports left out of the file for a reason the app doesn't know", async () => {
        // Given an ABA file that is still being generated
        const {promise, resolve} = Promise.withResolvers<PayViaABAResult>();
        renderModal(promise);

        // When it arrives without a report the backend skipped for a reason added after this version of the app
        await act(async () => resolve({abaFile, skippedReportIDs: {someNewReason: ['456']}}));

        // Then the user is still told some reports weren't included, since those reports stay unpaid
        expect(screen.getByText('iou.reportsLeftOutOfABAFile', {exact: false})).toBeOnTheScreen();
    });

    it("tells the user why the ABA file couldn't be generated", async () => {
        // Given an ABA file the backend refuses to generate
        const {promise, reject} = Promise.withResolvers<PayViaABAResult>();
        renderModal(promise);

        // When the request fails
        await act(async () => reject(new HttpsError({message: 'Missing deposit account'})));

        // Then the user is told why, and there's nothing to save
        expect(screen.getByText('Failed: Missing deposit account')).toBeOnTheScreen();
        expect(saveTextFile).not.toHaveBeenCalled();
    });
});
