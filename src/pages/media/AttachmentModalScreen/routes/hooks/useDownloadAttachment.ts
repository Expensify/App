import {useSession} from '@components/OnyxListItemProvider';

import useLocalize from '@hooks/useLocalize';

import addEncryptedAuthTokenToURL from '@libs/addEncryptedAuthTokenToURL';
import {getFileName} from '@libs/fileDownload/FileUtils';
import type {AvatarSource} from '@libs/UserAvatarUtils';

import type {DownloadAttachmentCallback} from '@pages/media/AttachmentModalScreen/AttachmentModalBaseContent/types';

import {startAttachmentDownload} from '@userActions/Download';

import CONST from '@src/CONST';

import {useState} from 'react';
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

    /**
     * Download the currently viewed attachment.
     */
    const downloadAttachment: DownloadAttachmentCallback = ({source, file}) => {
        let sourceURL = source;
        if (isAuthTokenRequired && typeof sourceURL === 'string') {
            sourceURL = addEncryptedAuthTokenToURL(sourceURL, encryptedAuthToken);
        }

        if (typeof sourceURL === 'string') {
            const fileName = type === CONST.ATTACHMENT_TYPE.SEARCH ? getFileName(`${sourceURL}`) : file?.name;
            const shouldUnlink = !draftTransactionID;
            // A second press before the button is disabled joins the running download, so the source is added only once
            setDownloadingSources((sources) => (sources.includes(source) ? sources : [...sources, source]));
            startAttachmentDownload(translate, sourceURL, fileName ?? '', shouldUnlink).finally(() => {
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
