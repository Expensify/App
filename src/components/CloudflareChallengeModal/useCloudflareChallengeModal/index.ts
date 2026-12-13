/** Lets HTTP actions open the challenge through the global modal stack. */
import CloudflareChallengeModal from '@components/CloudflareChallengeModal/CloudflareChallengeModal';
import {ModalActions, useModal} from '@components/Modal/Global/ModalContext';

import {cloudflareChallengeModalRef} from '@libs/actions/CloudflareChallenge';

import {useEffect, useImperativeHandle, useRef} from 'react';

let nextChallengeID = 0;

function useCloudflareChallengeModal() {
    const modal = useModal();
    const dismissRef = useRef<(() => void) | undefined>(undefined);

    function show() {
        nextChallengeID += 1;
        // Scope widget callbacks to this entry so a late callback cannot close a newer modal.
        const id = `cloudflare-challenge-${nextChallengeID}`;
        const result = modal.showModal({
            component: CloudflareChallengeModal,
            id,
            props: {
                onSuccess: () => modal.closeModalByID(id, {action: ModalActions.CONFIRM}),
                onDismiss: () => modal.closeModalByID(id),
            },
        });

        // If the host unmounts, the provider might unmount too and never process the close.
        const cancelled = Promise.withResolvers<boolean>();
        const dismiss = () => {
            cancelled.resolve(false);
            modal.closeModalByID(id);
        };
        dismissRef.current = dismiss;
        return Promise.race([result.then(({action}) => action === ModalActions.CONFIRM), cancelled.promise]).finally(() => {
            if (dismissRef.current !== dismiss) {
                return;
            }
            dismissRef.current = undefined;
        });
    }

    useImperativeHandle(cloudflareChallengeModalRef, () => ({show, dismiss: () => dismissRef.current?.()}));
    useEffect(() => () => dismissRef.current?.(), []);
}

export default useCloudflareChallengeModal;
