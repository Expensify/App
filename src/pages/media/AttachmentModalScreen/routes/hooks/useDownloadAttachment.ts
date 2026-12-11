import {useSession} from '@components/OnyxListItemProvider';

import useLocalize from '@hooks/useLocalize';

import addEncryptedAuthTokenToURL from '@libs/addEncryptedAuthTokenToURL';
import downloadAttachmentFile from '@libs/fileDownload/downloadAttachmentFile';
import {getFileName} from '@libs/fileDownload/FileUtils';
import type {AvatarSource} from '@libs/UserAvatarUtils';

import type {DownloadAttachmentCallback} from '@pages/media/AttachmentModalScreen/AttachmentModalBaseContent/types';

import CONST from '@src/CONST';

import {useRef, useState} from 'react';
import {Keyboard} from 'react-native';

type UseDownloadAttachmentProps = {
    isAuthTokenRequired?: boolean;
    type?: string;
    draftTransactionID?: string;
};

function useDownloadAttachment({isAuthTokenRequired, type, draftTransactionID}: UseDownloadAttachmentProps = {}) {
    const {translate} = useLocalize();
    const session = useSession();
    const encryptedAuthToken = session?.encryptedAuthToken ?? '';
    // Tracked per source, because the carousel can show another attachment while one is still downloading
    const [downloadingSources, setDownloadingSources] = useState<AvatarSource[]>([]);
    // The same sources, updated right away: two presses before the next render would both see the old state
    const inFlightSources = useRef(new Set<AvatarSource>());

    /**
     * Download the currently viewed attachment.
     */
    const downloadAttachment: DownloadAttachmentCallback = ({source, file}) => {
        // A disabled menu item can still be selected with the keyboard, so a repeated download is ignored here
        if (inFlightSources.current.has(source)) {
            return;
        }

        let sourceURL = source;
        if (isAuthTokenRequired && typeof sourceURL === 'string') {
            sourceURL = addEncryptedAuthTokenToURL(sourceURL, encryptedAuthToken);
        }

        if (typeof sourceURL === 'string') {
            const fileName = type === CONST.ATTACHMENT_TYPE.SEARCH ? getFileName(`${sourceURL}`) : file?.name;
            const shouldUnlink = !draftTransactionID;
            inFlightSources.current.add(source);
            setDownloadingSources((sources) => [...sources, source]);
            downloadAttachmentFile(translate, sourceURL, fileName ?? '', shouldUnlink).finally(() => {
                inFlightSources.current.delete(source);
                setDownloadingSources((sources) => sources.filter((downloadingSource) => downloadingSource !== source));
            });
        }

        // At ios, if the keyboard is open while opening the attachment, then after downloading
        // the attachment keyboard will show up. So, to fix it we need to dismiss the keyboard.
        Keyboard.dismiss();
    };

    return {downloadAttachment, downloadingSources};
}

export default useDownloadAttachment;
