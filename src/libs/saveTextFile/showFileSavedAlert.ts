/** No-op base: only Android needs a confirmation, because iOS shows the Save to Files screen and web shows the browser's download. */
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- base for the platform-split signature
function showFileSavedAlert(translate: LocalizedTranslate) {}

export default showFileSavedAlert;
