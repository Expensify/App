import type {DownloadError} from '@libs/fileDownload/types';

import CONST from '@src/CONST';

import useDecisionModal from './useDecisionModal';
import useLocalize from './useLocalize';

/**
 * The offline and download-error alerts shared by the bulk-action export flows, so the settlement export and the
 * search bulk actions surface the same copy.
 */
function useDownloadErrorModals() {
    const {translate} = useLocalize();
    const {showDecisionModal} = useDecisionModal();

    const showOfflineModal = () => {
        showDecisionModal({
            title: translate('common.youAppearToBeOffline'),
            prompt: translate('common.offlinePrompt'),
            secondOptionText: translate('common.buttonConfirm'),
        });
    };

    const showDownloadErrorModal = () => {
        showDecisionModal({
            title: translate('common.downloadFailedTitle'),
            prompt: translate('common.downloadFailedDescription'),
            secondOptionText: translate('common.buttonConfirm'),
        });
    };

    // The backend caps a CSV export, and reports it either way: a web download gets the code in the JSON body with
    // HTTP 200, while a native download gets a real 413 status.
    const showExportDownloadErrorModal = (error?: DownloadError) => {
        if (error?.jsonCode !== CONST.JSON_CODE.REQUEST_ENTITY_TOO_LARGE && error?.httpStatus !== CONST.HTTP_STATUS.REQUEST_ENTITY_TOO_LARGE) {
            showDownloadErrorModal();
            return;
        }
        showDecisionModal({
            title: translate('exportDownload.failedTitle'),
            prompt: translate('exportDownload.tooLargeBody'),
            secondOptionText: translate('common.buttonConfirm'),
        });
    };

    return {showOfflineModal, showDownloadErrorModal, showExportDownloadErrorModal};
}

export default useDownloadErrorModals;
