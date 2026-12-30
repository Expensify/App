import type {WebClipboardEvent} from '@src/types/utils/PlatformTypes';

/** Calls the handler for every paste on the page, before the element that was pasted into gets the event. Does nothing on native. */
type UseDocumentPasteListener = (onPaste: (event: WebClipboardEvent) => void) => void;

export default UseDocumentPasteListener;
