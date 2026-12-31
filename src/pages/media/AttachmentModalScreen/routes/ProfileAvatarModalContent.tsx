import useDefaultAvatars from '@hooks/useDefaultAvatars';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';

import {openPublicProfilePage} from '@libs/actions/PersonalDetails';
import {temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';
import {getFullSizeAvatar} from '@libs/UserAvatarUtils';
import {isValidAccountRoute} from '@libs/ValidationUtils';

import type {AttachmentModalBaseContentProps} from '@pages/media/AttachmentModalScreen/AttachmentModalBaseContent/types';
import AttachmentModalContainer from '@pages/media/AttachmentModalScreen/AttachmentModalContainer';
import type {AttachmentModalScreenProps} from '@pages/media/AttachmentModalScreen/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';

import React, {useEffect} from 'react';

import useDownloadAttachment from './hooks/useDownloadAttachment';

function ProfileAvatarModalContent({navigation, route}: AttachmentModalScreenProps<typeof SCREENS.DYNAMIC_PROFILE_AVATAR>) {
    const {accountID: accountIDParam, source: tempSource, originalFileName: tempOriginalFileName} = route.params;
    const accountID = Number(accountIDParam ?? CONST.DEFAULT_NUMBER_ID);

    const defaultAvatars = useDefaultAvatars();
    const {formatPhoneNumber, translate} = useLocalize();

    const [personalDetail] = usePersonalDetail(accountID);
    const [personalDetailLoadingState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_PERSONAL_DETAILS_LOADING_STATE}${accountID}`);
    const avatarURL = personalDetail?.avatar ?? '';
    const displayName = temporaryGetDisplayNameOrDefault({passedPersonalDetails: personalDetail, translate, formatPhoneNumber});

    const [isLoadingApp = true] = useOnyx(ONYXKEYS.IS_LOADING_APP);
    const isLoading = personalDetailLoadingState?.isLoading ?? (isLoadingApp && !Object.keys(personalDetail ?? {}).length);

    useEffect(() => {
        if (!isValidAccountRoute(Number(accountID))) {
            return;
        }
        openPublicProfilePage(accountID);
    }, [accountID]);

    // Temp variables are coming as '' therefore || is needed
    const source = tempSource || getFullSizeAvatar({avatarSource: avatarURL, accountID, defaultAvatars});
    const originalFileName = tempOriginalFileName || (personalDetail?.originalFileName ?? '');

    const shouldShowNotFoundPage = !avatarURL;

    const {downloadAttachment: onDownloadAttachment, downloadingSources} = useDownloadAttachment();

    const contentProps: AttachmentModalBaseContentProps = {
        source,
        originalFileName,
        headerTitle: displayName,
        isLoading,
        shouldShowNotFoundPage,
        maybeIcon: true,
        onDownloadAttachment,
        downloadingSources,
        shouldCloseOnSwipeDown: true,
    };

    return (
        <AttachmentModalContainer
            navigation={navigation}
            contentProps={contentProps}
        />
    );
}

export default ProfileAvatarModalContent;
