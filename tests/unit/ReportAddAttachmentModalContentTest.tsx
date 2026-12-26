import {render} from '@testing-library/react-native';

import type AttachmentModalContainerProps from '@pages/media/AttachmentModalScreen/AttachmentModalContainer/types';
import ReportAddAttachmentModalContent from '@pages/media/AttachmentModalScreen/routes/report/ReportAddAttachmentModalContent';
import type {AttachmentModalScreenProps} from '@pages/media/AttachmentModalScreen/types';

import type SCREENS from '@src/SCREENS';
import type {FileObject} from '@src/types/utils/Attachment';

import React from 'react';

import createMock from '../utils/createMock';

type Screen = typeof SCREENS.REPORT_ADD_ATTACHMENT;

let mockContainerProps: AttachmentModalContainerProps<Screen> | undefined;
let mockBeforeRemove: (() => void) | undefined;

jest.mock('@hooks/useOnyx', () => () => [undefined]);
jest.mock('@hooks/useNetwork', () => () => ({isOffline: true}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1}));
jest.mock('@hooks/useReportIsArchived', () => () => false);
jest.mock('@hooks/useBeforeRemove', () => (onBeforeRemove: () => void) => {
    mockBeforeRemove = onBeforeRemove;
});
jest.mock('@libs/actions/Report', () => ({openReport: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({dismissModal: jest.fn()}));
jest.mock('@pages/media/AttachmentModalScreen/routes/hooks/useDownloadAttachment', () => () => jest.fn());
jest.mock('@pages/media/AttachmentModalScreen/routes/hooks/useNavigateToReportOnRefresh', () => jest.fn());
jest.mock('@pages/media/AttachmentModalScreen/routes/hooks/useReportAttachmentModalType', () => () => undefined);
jest.mock('@pages/media/AttachmentModalScreen/routes/report/ReportAddAttachmentModalContent/AddAttachmentModalCarouselView', () => () => null);
jest.mock('@pages/media/AttachmentModalScreen/AttachmentModalContainer', () => (props: AttachmentModalContainerProps<Screen>) => {
    mockContainerProps = props;
    return null;
});

const pickedFiles: FileObject[] = [
    {name: 'photo.jpg', type: 'image/jpeg', uri: 'blob:http://localhost/photo'},
    {name: 'invoice.pdf', type: 'application/pdf', uri: 'blob:http://localhost/invoice'},
];

function renderPreview(onConfirm: (file: FileObject | FileObject[]) => void = jest.fn()) {
    const props = createMock<AttachmentModalScreenProps<Screen>>({route: {params: {reportID: '1', file: pickedFiles, onConfirm}}});
    render(
        <ReportAddAttachmentModalContent
            route={props.route}
            navigation={props.navigation}
        />,
    );
}

describe('ReportAddAttachmentModalContent', () => {
    let revokeObjectURLSpy: jest.SpyInstance;

    beforeEach(() => {
        mockContainerProps = undefined;
        mockBeforeRemove = undefined;
        revokeObjectURLSpy = jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    });

    afterEach(() => {
        revokeObjectURLSpy.mockRestore();
    });

    it('releases the blob URLs of picked files when the preview is dismissed without sending', () => {
        // Given a preview of two picked files
        renderPreview();

        // When the preview screen is removed without the user confirming, as on close, Escape or browser Back
        mockBeforeRemove?.();

        // Then nothing will read those files again, so each of their blob URLs is released
        expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:http://localhost/photo');
        expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:http://localhost/invoice');
    });

    it('keeps the blob URLs of files that are sent', () => {
        // Given a preview of two picked files
        const onConfirm = jest.fn();
        renderPreview(onConfirm);

        // When the user sends them: the modal reports the confirmation before it closes the screen, and only confirms after the close
        mockContainerProps?.contentProps.onWillConfirm?.();
        mockBeforeRemove?.();
        mockContainerProps?.contentProps.onConfirm?.(pickedFiles);

        // Then the files are sent with their blob URLs intact, because the optimistic message and the offline queue still read them
        expect(onConfirm).toHaveBeenCalledWith(pickedFiles);
        expect(revokeObjectURLSpy).not.toHaveBeenCalled();
    });
});
