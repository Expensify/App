import type {Attachment} from '@components/Attachments/types';
import type {PopoverMenuItem} from '@components/PopoverMenu';

import type {AvatarSource} from '@libs/UserAvatarUtils';

import type CONST from '@src/CONST';
import type * as OnyxTypes from '@src/types/onyx';
import type {FileObject} from '@src/types/utils/Attachment';

import type {ComponentRef, RefObject} from 'react';
import type {RotationDegrees} from 'react-fast-pdf';
import type {StyleProp, View, ViewStyle} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

type AttachmentModalOnCloseOptions = {
    shouldCallDirectly?: boolean;
};

type AttachmentModalContentData = {
    source: AvatarSource;
    file: FileObject | undefined;
};

type ThreeDotsMenuItemFactoryProps = AttachmentModalContentData & {
    isLocalSource: boolean;
};

type ThreeDotsMenuItemFactory = (props: ThreeDotsMenuItemFactoryProps) => PopoverMenuItem[];

type DownloadAttachmentCallback = (props: AttachmentModalContentData) => void;

type AttachmentContentProps = {
    fileToDisplay: FileObject | undefined;
    files: FileObject | FileObject[] | undefined;
};
type AttachmentContent = React.FC<AttachmentContentProps>;

type AttachmentModalBaseContentProps = {
    /** Optional source (URL, SVG function) for the image shown. If not passed in via props must be specified when modal is opened. */
    source?: AvatarSource;

    attachmentID?: string;

    /** Fallback source (URL, SVG function) for the image shown. */
    fallbackSource?: AvatarSource;

    /** Optional file object to be used for the attachment. If not passed in via props must be specified when modal is opened. */
    file?: FileObject | FileObject[];

    /** The index of the file to display in the carousel */
    fileToDisplayIndex?: number;

    /** Optional original filename when uploading */
    originalFileName?: string;

    /** Whether source url requires authentication */
    isAuthTokenRequired?: boolean;

    /** Title shown in the header of the modal */
    headerTitle?: string;

    /** The menu items for the three dots button */
    threeDotsMenuItems?: PopoverMenuItem[] | ThreeDotsMenuItemFactory;

    /** The report that has this attachment */
    report?: OnyxEntry<OnyxTypes.Report>;

    reportID?: string;
    type?: ValueOf<typeof CONST.ATTACHMENT_TYPE>;

    /** If the attachment originates from a note, the accountID will represent the author of that note. */
    accountID?: number;

    isLoading?: boolean;

    /** Denotes whether it is a workspace avatar or not */
    isWorkspaceAvatar?: boolean;

    /** Denotes whether it can be an icon (ex: SVG) */
    maybeIcon?: boolean;

    shouldShowNotFoundPage?: boolean;
    shouldShowCarousel?: boolean;
    shouldShowDownloadButton?: boolean;
    shouldShowRotateButton?: boolean;
    onRotateButtonPress?: () => void;

    /** Whether we should show a loading indicator replacing the rotate button */
    isRotating?: boolean;

    shouldDisableSendButton?: boolean;
    shouldDisplayHelpButton?: boolean;
    shouldMinimizeMenuButton?: boolean;
    attachmentLink?: string;

    /** Ref to the submit button */
    submitRef?: RefObject<ComponentRef<typeof View> | HTMLElement | null>;

    AttachmentContent?: AttachmentContent;

    /** Callback triggered when the download button is pressed */
    onDownloadAttachment?: DownloadAttachmentCallback;

    /** Sources still downloading; the download button shows a spinner while the attachment on screen is one of them */
    downloadingSources?: AvatarSource[];

    /**
     * When true, allows the download button to appear even when there is no report context (e.g. the report is empty
     * and the type is not SEARCH). Use this for standalone document viewers like WorkspaceDocumentModalContent that
     * pass onDownloadAttachment but do not operate within a report.
     */
    shouldAllowDownloadOutsideReportContext?: boolean;

    /** Optional callback to fire when we want to preview an image and approve it for use. */
    onConfirm?: (file: FileObject | FileObject[]) => void;

    /** Called as soon as the user confirms, before the modal starts closing. `onConfirm` itself can run a frame after the modal has closed. */
    onWillConfirm?: () => void;

    /** Set when `onConfirm` navigates off the current screen, so the modal sequences its close with that transition instead of flashing the screen underneath. */
    confirmLeavesScreen?: boolean;

    onClose?: (options?: AttachmentModalOnCloseOptions) => void;

    /** Optional callback to fire when we want to do something after attachment carousel changes. */
    onCarouselAttachmentChange?: (attachment: Attachment) => void;

    /** Transaction object. When provided, will be used instead of fetching from Onyx. */
    transaction?: OnyxEntry<OnyxTypes.Transaction>;

    /** Allows users to swipe down to close the modal */
    shouldCloseOnSwipeDown?: boolean;

    /** Footer action buttons to display below the image */
    footerActionButtons?: React.ReactNode;

    /** Custom content to render instead of the default attachment view (e.g., crop view) */
    customAttachmentContent?: React.ReactNode;

    /** Extra styles to pass for the attachment view container */
    attachmentViewContainerStyles?: StyleProp<ViewStyle>;

    /** Content drawn on top of the attachment, such as a page switcher */
    attachmentOverlay?: React.ReactNode;

    /** Controlled rotation angle for the PDF */
    pdfRotation?: RotationDegrees;
};

export type {AttachmentModalBaseContentProps, AttachmentModalOnCloseOptions, DownloadAttachmentCallback, AttachmentContentProps, ThreeDotsMenuItemFactory};
