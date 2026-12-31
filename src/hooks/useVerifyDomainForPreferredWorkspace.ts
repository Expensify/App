/**
 * Sends admins of an unverified domain to domain verification when they turn on a group's preferred workspace,
 * because the server only lets a verified domain restrict its members to a workspace.
 */
import {ModalActions} from '@components/Modal/Global/ModalContext';

import Navigation from '@navigation/Navigation';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import {domainValidatedSelector} from '@selectors/Domain';

import useConfirmModal from './useConfirmModal';
import useLocalize from './useLocalize';
import useOnyx from './useOnyx';

function useVerifyDomainForPreferredWorkspace(domainAccountID: number) {
    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const [isDomainValidated = false] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {selector: domainValidatedSelector});

    const showVerifyDomainModal = async () => {
        const {action} = await showConfirmModal({
            title: translate('domain.verifyDomain.title'),
            prompt: translate('domain.groups.verifyDomainForPreferredWorkspaceMessage'),
            confirmText: translate('domain.verifyDomain.title'),
            cancelText: translate('common.cancel'),
        });
        if (action !== ModalActions.CONFIRM) {
            return;
        }
        Navigation.navigate(ROUTES.DOMAIN_GROUPS_VERIFY.getRoute(domainAccountID));
    };

    return {isDomainValidated, showVerifyDomainModal};
}

export default useVerifyDomainForPreferredWorkspace;
