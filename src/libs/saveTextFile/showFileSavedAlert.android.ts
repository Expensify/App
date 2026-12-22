import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import {showSuccessAlert} from '@libs/fileDownload/FileUtils';

function showFileSavedAlert(translate: LocalizedTranslate) {
    showSuccessAlert(translate);
}

export default showFileSavedAlert;
