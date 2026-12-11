import {ModalActions} from '@components/Modal/Global/ModalContext';

import {getUpcomingHotelStaysForDefaultWorkspaceChange} from '@libs/actions/Travel';
import Log from '@libs/Log';

import {setNameValuePair} from '@userActions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {hasOpenTravelCardSelector} from '@src/selectors/Card';

import useConfirmModal from './useConfirmModal';
import useLocalize from './useLocalize';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import usePolicy from './usePolicy';

/**
 * Changing the default workspace deactivates the Expensify Travel Card from the current one, which can cost travelers
 * their upcoming hotel stays. Returns a function that warns about those stays first, and reports whether it changed.
 */
function useSetDefaultWorkspace() {
    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const {isOffline} = useNetwork();
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const activePolicy = usePolicy(activePolicyID);
    const [hasOpenTravelCard] = useOnyx(ONYXKEYS.CARD_LIST, {selector: hasOpenTravelCardSelector});

    return async (policyID: string): Promise<boolean> => {
        // Offline, the count can't be fetched, and the card only changes once the change reaches the server.
        if (hasOpenTravelCard && !isOffline) {
            let upcomingHotelStayCount = 0;
            try {
                upcomingHotelStayCount = await getUpcomingHotelStaysForDefaultWorkspaceChange(policyID);
            } catch (error) {
                // The warning is advisory, so a failed check doesn't stop the change.
                Log.warn('[useSetDefaultWorkspace] Failed to get upcoming hotel stays', {error});
            }
            if (upcomingHotelStayCount > 0) {
                const result = await showConfirmModal({
                    title: translate('workspace.common.changeDefaultWorkspace.title'),
                    prompt: translate('workspace.common.changeDefaultWorkspace.upcomingHotelStays', {count: upcomingHotelStayCount, workspaceName: activePolicy?.name ?? ''}),
                    confirmText: translate('workspace.common.changeDefaultWorkspace.confirm'),
                    cancelText: translate('common.cancel'),
                    buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                });
                if (result.action !== ModalActions.CONFIRM) {
                    return false;
                }
            }
        }

        // Without a default workspace there's nothing to restore if the change fails.
        // eslint-disable-next-line rulesdir/no-default-id-values
        setNameValuePair(ONYXKEYS.NVP_ACTIVE_POLICY_ID, policyID, activePolicyID ?? '');
        return true;
    };
}

export default useSetDefaultWorkspace;
