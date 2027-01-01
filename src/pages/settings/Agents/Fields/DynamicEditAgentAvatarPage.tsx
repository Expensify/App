import AttachmentPicker from '@components/AttachmentPicker';
import UserAvatar from '@components/Avatar/UserAvatar';
import AvatarPageFooter from '@components/AvatarPageFooter';
import Button from '@components/Button';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import Icon from '@components/Icon';
import {PressableWithFeedback} from '@components/Pressable';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useAgentAccountID from '@hooks/useAgentAccountID';
import useAvatarCrop from '@hooks/useAvatarCrop';
import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {AGENT_AVATARS} from '@libs/Avatars/AgentAvatarCatalog';
import type {AgentAvatarID} from '@libs/Avatars/AgentAvatarCatalog';
import {validateAvatarImage} from '@libs/AvatarUtils';
import type {CustomRNImageManipulatorResult} from '@libs/cropOrRotateImage/types';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import type {AvatarSource} from '@libs/UserAvatarUtils';

import {updateAgentAvatar} from '@userActions/Agent';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {FileObject} from '@src/types/utils/Attachment';

import React, {useState} from 'react';
import {View} from 'react-native';

type DynamicEditAgentAvatarPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.AGENTS.DYNAMIC_EDIT_AVATAR>;

type ImageData = {
    uri: string;
    name: string;
    type: string;
    file: File | CustomRNImageManipulatorResult | null;
};

const EMPTY_IMAGE_DATA: ImageData = {uri: '', name: '', type: '', file: null};

type OnSaveParams = {file: File | CustomRNImageManipulatorResult; uri: string} | {customExpensifyAvatarID: AgentAvatarID};

type EditAgentAvatarContentProps = {
    accountID: number;
    /** The accountID whose personal details (current avatar) to show, when it differs from accountID */
    personalDetailsAccountID?: number;

    /** The avatar to show while the agent's personal details are missing in this tab */
    fallbackAvatar?: string;

    /** The agent's data is still reaching this tab; saving would write from an incomplete copy */
    isSettling?: boolean;
    fallbackRoute?: Route;
    onSave?: (params: OnSaveParams) => void;
    initialPresetID?: string;
};

function EditAgentAvatarContent({accountID, personalDetailsAccountID = accountID, fallbackAvatar, isSettling = false, fallbackRoute, onSave, initialPresetID}: EditAgentAvatarContentProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const icons = useMemoizedLazyExpensifyIcons(['Upload']);
    const presetAvatarSize = StyleUtils.getAvatarSize(CONST.AVATAR_SIZE.X_LARGE);

    const [personalDetails] = usePersonalDetail(personalDetailsAccountID);

    const initialBotAvatar: AgentAvatarID | null = !initialPresetID || !AGENT_AVATARS.isAvatarID(initialPresetID) ? null : initialPresetID;

    const [selectedBotAvatar, setSelectedBotAvatar] = useState<AgentAvatarID | null>(() => initialBotAvatar);
    const [imageData, setImageData] = useState<ImageData>(EMPTY_IMAGE_DATA);
    const [errorData, setErrorData] = useState<{validationError: TranslationPaths | null; phraseParam: Record<string, unknown>}>({validationError: null, phraseParam: {}});

    const isDirty = selectedBotAvatar !== initialBotAvatar || imageData.uri !== '';

    const {suppressDiscardPrompt} = useDiscardChangesConfirmation({
        getHasUnsavedChanges: () => isDirty,
    });

    const currentAvatar = personalDetails?.avatar ?? fallbackAvatar;
    let previewSource: AvatarSource = currentAvatar ?? '';
    if (selectedBotAvatar) {
        previewSource = AGENT_AVATARS.getLocal(selectedBotAvatar) ?? '';
    } else if (imageData.uri) {
        previewSource = imageData.uri;
    }

    const onImageSelected = (file: File | CustomRNImageManipulatorResult) => {
        setSelectedBotAvatar(null);
        setImageData({
            uri: file?.uri ?? '',
            name: file?.name ?? '',
            file,
            type: '',
        });
    };

    const {openCropper} = useAvatarCrop({buttonLabelKey: 'avatarPage.upload', onCropped: onImageSelected});

    const showAvatarCropModal = (image: FileObject) => {
        validateAvatarImage(image)
            .then((result) => {
                if (!result.isValid) {
                    setErrorData({validationError: result.errorKey ?? null, phraseParam: result.errorParams ?? {}});
                    return;
                }
                setErrorData({validationError: null, phraseParam: {}});
                openCropper(image);
            })
            .catch(() => {
                setErrorData({validationError: 'attachmentPicker.errorWhileSelectingCorruptedAttachment', phraseParam: {}});
            });
    };

    const handleSave = () => {
        // A save while the agent is settling would write from an incomplete copy of its data.
        if (!isDirty || isSettling) {
            return;
        }
        suppressDiscardPrompt();

        if (imageData.file) {
            if (onSave) {
                onSave({file: imageData.file, uri: imageData.uri});
                return;
            }
            updateAgentAvatar(accountID, {file: imageData.file, uri: imageData.uri}, currentAvatar);
            Navigation.goBack(fallbackRoute);
        }

        if (selectedBotAvatar) {
            const customExpensifyAvatarID = selectedBotAvatar;
            const uri = AGENT_AVATARS.resolveURI(customExpensifyAvatarID);
            if (onSave) {
                onSave({customExpensifyAvatarID});
                return;
            }
            updateAgentAvatar(accountID, {customExpensifyAvatarID, uri}, currentAvatar);
            Navigation.goBack(fallbackRoute);
        }
    };

    return (
        <ScreenWrapper
            testID={EditAgentAvatarContent.displayName}
            includeSafeAreaPaddingBottom
            offlineIndicatorStyle={styles.mtAuto}
        >
            <HeaderWithBackButtonAndTitle
                title={translate('editAgentAvatarPage.title')}
                onBackButtonPress={() => Navigation.goBack(fallbackRoute)}
            />
            <ScrollView
                style={styles.flex1}
                contentContainerStyle={styles.flexGrow1}
                keyboardShouldPersistTaps="handled"
            >
                <View style={[styles.flexColumn, styles.gap5, styles.alignItemsCenter, styles.pb10]}>
                    <UserAvatar
                        containerStyles={styles.alignSelfCenter}
                        imageStyles={styles.alignSelfCenter}
                        source={previewSource}
                        accountID={accountID}
                        size={CONST.AVATAR_SIZE.XXXX_LARGE}
                    />
                    <AttachmentPicker
                        type={CONST.ATTACHMENT_PICKER_TYPE.IMAGE}
                        shouldValidateImage={false}
                    >
                        {({openPicker}) => (
                            <Button
                                sentryLabel={CONST.SENTRY_LABEL.EDIT_AGENT_PAGE.UPLOAD_PHOTO}
                                accessibilityLabel={translate('avatarPage.uploadPhoto')}
                                onPress={() => {
                                    openPicker({
                                        onPicked: (data) => showAvatarCropModal(data.at(0) ?? {}),
                                    });
                                }}
                            >
                                <Button.Icon src={icons.Upload} />
                                <Button.Text>{translate('avatarPage.uploadPhoto')}</Button.Text>
                            </Button>
                        )}
                    </AttachmentPicker>
                </View>
                <View style={[styles.ph5, styles.pb5, styles.flexColumn, styles.gap3]}>
                    <Text style={[styles.sidebarLinkText, styles.optionAlternateText, styles.textLabelSupporting, styles.pre, styles.ph2]}>{translate('avatarPage.choosePresetAvatar')}</Text>
                    <View style={styles.avatarSelectorListContainer}>
                        {AGENT_AVATARS.ordered.map(({id, local}) => {
                            const isSelected = selectedBotAvatar === id;
                            return (
                                <PressableWithFeedback
                                    key={id}
                                    accessible
                                    accessibilityRole="button"
                                    accessibilityLabel={translate('avatarPage.selectAvatar')}
                                    sentryLabel={CONST.SENTRY_LABEL.EDIT_AGENT_PAGE.BOT_AVATAR_SELECTOR}
                                    onPress={() => {
                                        setSelectedBotAvatar(() => id);
                                        setImageData(EMPTY_IMAGE_DATA);
                                    }}
                                    style={[styles.avatarSelectorWrapper, isSelected && styles.avatarSelected]}
                                >
                                    <View style={styles.avatarSelectorContainer}>
                                        <Icon
                                            src={local}
                                            width={presetAvatarSize}
                                            height={presetAvatarSize}
                                            additionalStyles={StyleUtils.getAvatarBorderStyle(CONST.AVATAR_SIZE.X_LARGE, CONST.AVATAR_SHAPE.CIRCLE)}
                                        />
                                    </View>
                                </PressableWithFeedback>
                            );
                        })}
                    </View>
                </View>
            </ScrollView>
            <AvatarPageFooter
                validationError={errorData.validationError}
                phraseParam={errorData.phraseParam}
                isDirty={isDirty && !isSettling}
                onSave={handleSave}
            />
        </ScreenWrapper>
    );
}

EditAgentAvatarContent.displayName = 'EditAgentAvatarContent';

function DynamicEditAgentAvatarPage({route, navigation}: DynamicEditAgentAvatarPageProps) {
    const {accountID, personalDetailsAccountID, isSettling, fallbackAvatar} = useAgentAccountID(route.params.accountID, navigation);
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.AGENT_EDIT_AVATAR.path);
    return (
        <EditAgentAvatarContent
            accountID={accountID}
            personalDetailsAccountID={personalDetailsAccountID}
            fallbackAvatar={fallbackAvatar}
            isSettling={isSettling}
            fallbackRoute={backPath}
        />
    );
}

DynamicEditAgentAvatarPage.displayName = 'DynamicEditAgentAvatarPage';

export type {OnSaveParams};
export {EditAgentAvatarContent};
export default DynamicEditAgentAvatarPage;
