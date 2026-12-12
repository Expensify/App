import useDecisionModal from './useDecisionModal';
import useLocalize from './useLocalize';

/**
 * Provides one-button alerts through the global decision modal.
 */
function useAlertModals() {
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

    const showMoveReportUnavailableModal = () => {
        showDecisionModal({
            title: translate('search.mergeReportsSuggestion.destinationUnavailableTitle'),
            prompt: translate('search.mergeReportsSuggestion.destinationUnavailableDescription'),
            secondOptionText: translate('common.buttonConfirm'),
        });
    };

    return {showOfflineModal, showDownloadErrorModal, showMoveReportUnavailableModal};
}

export default useAlertModals;
