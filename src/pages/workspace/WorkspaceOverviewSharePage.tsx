import expensifyLogo from '@assets/images/expensify-logo-round-transparent.png';

import ContextMenuItem from '@components/ContextMenuItem';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItem from '@components/MenuItem';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import {useSession} from '@components/OnyxListItemProvider';
import QRShareWithDownload from '@components/QRShare/QRShareWithDownload';
import type {QRShareWithDownloadHandle} from '@components/QRShare/QRShareWithDownload/types';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useEnvironment from '@hooks/useEnvironment';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearPolicyErrorField, setPolicyAutomaticJoiningEnabled} from '@libs/actions/Policy/Policy';
import Clipboard from '@libs/Clipboard';
import {getEmailDomain} from '@libs/LoginUtils';
import Parser from '@libs/Parser';
import {isSubmitPolicy} from '@libs/PolicyUtils';
import {getDefaultWorkspaceAvatar, getRoom} from '@libs/ReportUtils';
import shouldAllowDownloadQRCode from '@libs/shouldAllowDownloadQRCode';
import addTrailingForwardSlash from '@libs/UrlUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import type {ImageSourcePropType} from 'react-native';

import React, {useRef} from 'react';
import {View} from 'react-native';

import type {WithPolicyProps} from './withPolicy';

import AccessOrNotFoundWrapper from './AccessOrNotFoundWrapper';
import withPolicy from './withPolicy';
import ToggleSettingOptionRow from './workflows/ToggleSettingsOptionRow';

function WorkspaceOverviewSharePage({policy}: WithPolicyProps) {
    const icons = useMemoizedLazyExpensifyIcons(['Checkmark', 'Copy', 'Download', 'FallbackAvatar']);
    const styles = useThemeStyles();
    const {cardMenuItemHoverInset} = useLayoutSpacing();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const {environmentURL} = useEnvironment();
    const qrCodeRef = useRef<QRShareWithDownloadHandle>(null);
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const session = useSession();
    const [isFromPublicDomain] = useOnyx(ONYXKEYS.ACCOUNT, {selector: (account) => account?.isFromPublicDomain});

    const policyName = policy?.name ?? '';
    const policyID = policy?.id;
    const adminEmail = session?.email ?? '';
    const urlWithTrailingSlash = addTrailingForwardSlash(environmentURL);

    const url = policyID ? `${urlWithTrailingSlash}${ROUTES.WORKSPACE_JOIN_USER.getRoute(policyID, adminEmail)}` : '';

    const hasAvatar = !!policy?.avatarURL;
    const logo = hasAvatar ? (policy?.avatarURL as ImageSourcePropType) : undefined;

    const defaultWorkspaceAvatar = getDefaultWorkspaceAvatar(policyName) || icons.FallbackAvatar;
    const defaultWorkspaceAvatarColors = policyID ? StyleUtils.getDefaultWorkspaceAvatarColor(policyID) : StyleUtils.getDefaultWorkspaceAvatarColor('');

    const svgLogo = !hasAvatar ? defaultWorkspaceAvatar : undefined;
    const logoBackgroundColor = !hasAvatar ? defaultWorkspaceAvatarColors.backgroundColor?.toString() : undefined;
    const svgLogoFillColor = !hasAvatar ? defaultWorkspaceAvatarColors.fill : undefined;

    const adminRoomReportID = !policy?.id ? undefined : (getRoom(CONST.REPORT.CHAT_TYPE.POLICY_ADMINS, policy?.id)?.reportID ?? String(policy?.chatReportIDAdmins));

    const adminsRoomLink = adminRoomReportID ? `${urlWithTrailingSlash}${ROUTES.REPORT_WITH_ID.getRoute(adminRoomReportID)}` : '';

    // Keep the toggle hidden until the saved value is loaded so an unknown value is never presented as disabled.
    // Submit workspaces are hidden because the backend rejects turning auto-join off for them.
    const ownerDomain = getEmailDomain(policy?.owner ?? '');
    const shouldShowPreApproveJoinRequests = !!ownerDomain && !isFromPublicDomain && !isSubmitPolicy(policy) && policy?.automaticJoiningEnabled !== undefined;
    const preApproveJoinRequestsTitle = translate('workspace.common.shareNote.preApproveJoinRequests', ownerDomain);

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN]}
        >
            <ScreenWrapper
                testID="WorkspaceOverviewSharePage"
                shouldShowOfflineIndicatorInWideScreen
                enableEdgeToEdgeBottomSafeAreaPadding
            >
                <HeaderWithBackButtonAndTitle title={translate('common.share')} />
                <ScrollView
                    style={[styles.flex1, styles.pt3]}
                    addBottomSafeAreaPadding
                >
                    <View style={[styles.flex1, shouldUseNarrowLayout ? styles.workspaceSectionMobile : styles.workspaceSection]}>
                        <View style={[styles.mh5]}>
                            <Text style={[styles.textHeadlineH1, styles.mb2]}>{translate('workspace.common.shareNote.header')}</Text>
                        </View>
                        <View style={[styles.renderHTML, styles.mh5, styles.mb9]}>
                            <RenderHTML html={translate('workspace.common.shareNote.content', adminsRoomLink)} />
                        </View>

                        <View style={[styles.workspaceSectionMobile, styles.ph9]}>
                            <QRShareWithDownload
                                ref={qrCodeRef}
                                url={url}
                                title={policyName}
                                logo={logo ?? expensifyLogo}
                                svgLogo={svgLogo}
                                svgLogoFillColor={svgLogoFillColor}
                                logoBackgroundColor={logoBackgroundColor}
                                logoRatio={CONST.QR.DEFAULT_LOGO_SIZE_RATIO}
                                logoMarginRatio={CONST.QR.DEFAULT_LOGO_MARGIN_RATIO}
                            />
                        </View>
                        <View style={[styles.mt3, styles.ph4]}>
                            <ContextMenuItem
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.SHARE_COPY}
                                isAnonymousAction
                                text={translate('qrCodes.copy')}
                                icon={icons.Copy}
                                successIcon={icons.Checkmark}
                                successText={translate('qrCodes.copied')}
                                onPress={() => Clipboard.setString(url)}
                                shouldLimitWidth={false}
                                // Matches the rounded highlight of the Download row below
                                wrapperStyle={[cardMenuItemHoverInset, styles.br2]}
                            />
                            {/* Remove this once https://github.com/Expensify/App/issues/19834 is done.
                            We shouldn't introduce platform specific code in our codebase.
                            This is a temporary solution while Web is not supported for the QR code download feature */}
                            {shouldAllowDownloadQRCode && (
                                <MenuItemSectionRoot
                                    onPress={() => qrCodeRef.current?.download?.()}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.SHARE_DOWNLOAD_QR_CODE}
                                >
                                    <MenuItem.Row>
                                        <MenuItem.Leading>
                                            <MenuItem.Icon src={icons.Download} />
                                        </MenuItem.Leading>
                                        <MenuItem.Content>
                                            <MenuItem.Title>{translate('common.download')}</MenuItem.Title>
                                        </MenuItem.Content>
                                    </MenuItem.Row>
                                </MenuItemSectionRoot>
                            )}
                            {!!policyID && shouldShowPreApproveJoinRequests && (
                                <ToggleSettingOptionRow
                                    wrapperStyle={styles.pv3}
                                    pendingAction={policy?.pendingFields?.automaticJoiningEnabled}
                                    errors={policy?.errorFields?.automaticJoiningEnabled ?? undefined}
                                    onCloseError={() => clearPolicyErrorField(policyID, 'automaticJoiningEnabled')}
                                    switchAccessibilityLabel={Parser.htmlToText(preApproveJoinRequestsTitle)}
                                    switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.SHARE_PRE_APPROVE_JOIN_REQUESTS}
                                    isActive={!!policy?.automaticJoiningEnabled}
                                    onToggle={(isEnabled) => setPolicyAutomaticJoiningEnabled(policyID, isEnabled, policy?.automaticJoiningEnabled)}
                                >
                                    <View style={[styles.flex1, styles.mr6, styles.renderHTML]}>
                                        <RenderHTML html={`<comment>${preApproveJoinRequestsTitle}</comment>`} />
                                    </View>
                                </ToggleSettingOptionRow>
                            )}
                        </View>
                    </View>
                </ScrollView>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicy(WorkspaceOverviewSharePage);
