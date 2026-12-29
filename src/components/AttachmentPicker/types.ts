import type CONST from '@src/CONST';
import type {FileObject} from '@src/types/utils/Attachment';

import type {ReactNode} from 'react';
import type {ValueOf} from 'type-fest';

type PickerOptions = {
    /** A callback that will be called with the selected attachments. */
    onPicked: (files: FileObject[]) => void;
    /** A callback that will be called without a selected attachment. */
    onCanceled?: () => void;
    /** A callback that will be called when the modal was closed regardless of the picked/cancelled  */
    onClosed?: () => void;
};

/**
 * A function used to open a picker with specified options.
 *
 * @param options - The options for the picker, including callbacks for handling picked file and cancellation.
 */
type OpenPickerFunction = (options: PickerOptions) => void;

type AttachmentPickerProps = {
    /**
     * A renderProp with the following interface
     *
     * @example
     * <AttachmentPicker>
     * {({openPicker}) => (
     *     <Button
     *         onPress={() => {
     *             openPicker({
     *                 onPicked: (file) => {
     *                     // Display or upload File
     *                 },
     *             });
     *         }}
     *     />
     * )}
     * </AttachmentPicker>
     * */
    children: (props: {openPicker: OpenPickerFunction}) => ReactNode;

    /** The types of files that can be selected with this picker. */
    type?: ValueOf<typeof CONST.ATTACHMENT_PICKER_TYPE>;

    acceptedFileTypes?: Array<ValueOf<typeof CONST.API_ATTACHMENT_VALIDATIONS.ALLOWED_RECEIPT_EXTENSIONS>>;

    shouldHideCameraOption?: boolean;

    shouldHideGalleryOption?: boolean;

    /** Whether to validate the image and show the alert or not. */
    shouldValidateImage?: boolean;

    /** Allow multiple file selection */
    allowMultiple?: boolean;

    /** Whether to allow multiple files to be selected. */
    fileLimit?: number;

    /** Called when Files or Gallery is selected, before the native attachment menu starts closing. */
    onSelectPicker?: () => void;

    /** Called when the file or gallery picker launches, after any menu dismissal. */
    onOpenPicker?: () => void;

    /** When true, skip the Camera/Gallery/Document modal and open the document picker directly (native only). */
    shouldSkipAttachmentTypeModal?: boolean;
};

export default AttachmentPickerProps;
