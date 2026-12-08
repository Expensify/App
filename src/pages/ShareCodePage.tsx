import expensifyLogo from '@assets/images/expensify-logo-round-transparent.png';

import ContextMenuItem from '@components/ContextMenuItem';
import HeaderWithBackButton from '@components/HeaderWithBackButton';
import MenuItem from '@components/MenuItem';
import MenuItemNavigation from '@components/MenuItem/presets/MenuItemNavigation';
import QRShareWithDownload from '@components/QRShare/QRShareWithDownload';
import type {QRShareWithDownloadHandle} from '@components/QRShare/QRShareWithDownload/types';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useEnvironment from '@hooks/useEnvironment';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import {useDerivedReportNamesByReportIDs} from '@hooks/useReportAttributes';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {findLocalAvatarForURL} from '@libs/Avatars/AvatarLookup';
import Clipboard from '@libs/Clipboard';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {BackToParams} from '@libs/Navigation/types';
import {getReportNameFromNames} from '@libs/ReportAttributesUtils';
import {getReportName} from '@libs/ReportNameUtils';
import {
    getChatRoomSubtitle,
    getDefaultWorkspaceAvatar,
    getDisplayNameForParticipant,
    getInvoiceReceiverPolicyID,
    getParentNavigationSubtitle,
    getParticipantsAccountIDsForDisplay,
    getPolicyName,
    getReportForHeader,
    isExpenseReport,
    isMoneyRequestReport,
} from '@libs/ReportUtils';
import shouldAllowDownloadQRCode from '@libs/shouldAllowDownloadQRCode';
import addTrailingForwardSlash from '@libs/UrlUtils';
import {getAvatarURL} from '@libs/UserAvatarUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Policy, Report} from '@src/types/onyx';

import type {ImageSourcePropType} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';
import type {SvgProps} from 'react-native-svg';

import React, {useRef} from 'react';
import {View} from 'react-native';

type ShareCodePageOnyxProps = {
    report?: OnyxEntry<Report>;

    /** The policy for the report currently being looked at */
    policy?: OnyxEntry<Policy>;

    /** Whether to show only the QR code, without the rows under it */
    shouldShowQRCodeOnly?: boolean;
};

type ShareCodePageProps = ShareCodePageOnyxProps & BackToParams;

/**
 * When sharing a policy (workspace) only return user avatar that is user defined. Default ws avatars have separate logic.
 * In any other case default to expensify logo
 */

function getLogoForWorkspace(report: OnyxEntry<Report>, policy?: OnyxEntry<Policy>): ImageSourcePropType | undefined {
    if (!policy?.id || report?.type !== 'chat') {
        return expensifyLogo;
    }

    if (!policy.avatarURL) {
        return undefined;
    }

    return {uri: policy.avatarURL};
}

/**
 * The QR library spreads its `fill` prop onto the SVG logo even when it's undefined, which strips root
 * attributes like fill="none" that some avatars need (their stroke-only paths would fill black otherwise),
 * so only forward `fill` when it's actually set.
 */
function createAvatarQRLogo(LocalAvatarLogo: React.FC<SvgProps>): React.FC<SvgProps> {
    function AvatarQRLogo({fill, ...rest}: SvgProps) {
        return fill == null ? (
            <LocalAvatarLogo {...rest} />
        ) : (
            <LocalAvatarLogo
                fill={fill}
                {...rest}
            />
        );
    }
    return AvatarQRLogo;
}

function ShareCodePage({report, policy, backTo, shouldShowQRCodeOnly = false}: ShareCodePageProps) {
    const icons = useMemoizedLazyExpensifyIcons(['Cash', 'Checkmark', 'Copy', 'Download', 'FallbackAvatar']);
    const themeStyles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate, formatPhoneNumber} = useLocalize();
    const {environmentURL} = useEnvironment();
    const qrCodeRef = useRef<QRShareWithDownloadHandle>(null);

    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${report?.parentReportID}`);
    const invoiceReceiverPolicy = usePolicy(getInvoiceReceiverPolicyID(parentReport));
    const reportForTitle = getReportForHeader(report, parentReport);
    const derivedReportNames = useDerivedReportNamesByReportIDs([report?.parentReportID, reportForTitle?.reportID]);
    const derivedParentReportName = getReportNameFromNames(derivedReportNames, report?.parentReportID);
    const derivedTitleReportName = getReportNameFromNames(derivedReportNames, reportForTitle?.reportID);
    const isParentReportArchived = useReportIsArchived(report?.parentReportID);
    const isReportArchived = useReportIsArchived(report?.reportID);
    const isReport = !!report?.reportID;

    let subtitle;
    if (isReport) {
        if (isExpenseReport(report)) {
            subtitle = getPolicyName({
                report,
                unavailableTranslation: translate('workspace.common.unavailable'),
            });
        } else if (isMoneyRequestReport(report)) {
            // generate subtitle from participants; resolve the translation once, not per participant
            const hiddenText = translate('common.hidden');
            subtitle = getParticipantsAccountIDsForDisplay(report, undefined, true)
                .map((accountID) =>
                    getDisplayNameForParticipant({
                        accountID,
                        formatPhoneNumber,
                        hiddenTranslation: hiddenText,
                    }),
                )
                .join(' & ');
        } else {
            subtitle =
                getParentNavigationSubtitle({
                    report,
                    policy,
                    invoiceReceiverPolicy,
                    translate,
                    formatPhoneNumber,
                    parentReportName: derivedParentReportName,
                    isParentReportArchived,
                    currentUserAccountID: currentUserPersonalDetails.accountID,
                }).workspaceName ?? getChatRoomSubtitle(report, policy, conciergeReportID, translate, rules, false, isReportArchived);
        }
    } else {
        subtitle = currentUserPersonalDetails.login;
    }

    const title = isReport ? getReportName(reportForTitle, derivedTitleReportName) : (currentUserPersonalDetails.displayName ?? '');
    const urlWithTrailingSlash = addTrailingForwardSlash(environmentURL);
    const url = isReport
        ? `${urlWithTrailingSlash}${ROUTES.REPORT_WITH_ID.getRoute(report.reportID)}`
        : `${urlWithTrailingSlash}${DYNAMIC_ROUTES.PROFILE.getRoute(currentUserPersonalDetails.accountID ?? CONST.DEFAULT_NUMBER_ID)}`;

    // Catalog-backed avatars (agent/default user avatars) have a bundled local SVG. Render the profile QR logo from
    // that SVG rather than the CDN URL so it still shows offline; only user-uploaded avatars fall back to the URL.
    const LocalAvatarLogo = isReport ? undefined : findLocalAvatarForURL(currentUserPersonalDetails?.avatar);

    let logo: ImageSourcePropType | undefined;
    if (isReport) {
        logo = getLogoForWorkspace(report, policy);
    } else if (!LocalAvatarLogo) {
        const avatarURL = getAvatarURL({avatarSource: currentUserPersonalDetails?.avatar, accountID: currentUserPersonalDetails?.accountID});
        // A URL becomes an image source and an empty URL means no logo; an SVG component cannot be a QR logo image
        if (typeof avatarURL === 'string') {
            logo = avatarURL ? {uri: avatarURL} : undefined;
        } else if (typeof avatarURL !== 'function') {
            logo = avatarURL;
        }
    }

    // Default logos (avatars) are SVG and they require some special logic to display correctly
    let svgLogo: React.FC<SvgProps> | undefined = LocalAvatarLogo ? createAvatarQRLogo(LocalAvatarLogo) : undefined;
    let logoBackgroundColor: string | undefined;
    let svgLogoFillColor: string | undefined;

    if (!logo && !svgLogo && policy && !policy.avatarURL) {
        svgLogo = getDefaultWorkspaceAvatar(policy.name) || icons.FallbackAvatar;

        const defaultWorkspaceAvatarColors = StyleUtils.getDefaultWorkspaceAvatarColor(policy.id);
        logoBackgroundColor = defaultWorkspaceAvatarColors.backgroundColor?.toString();
        svgLogoFillColor = defaultWorkspaceAvatarColors.fill;
    }

    return (
        <ScreenWrapper testID="ShareCodePage">
            <HeaderWithBackButton
                title={translate('common.shareCode')}
                onBackButtonPress={() => {
                    if (!isReport) {
                        Navigation.goBack(backTo);
                        return;
                    }

                    Navigation.goBack(backTo ?? ROUTES.HOME);
                }}
                shouldShowBackButton
            />
            <ScrollView
                style={[themeStyles.flex1, themeStyles.pt3]}
                contentContainerStyle={themeStyles.pb5}
            >
                <View style={[themeStyles.workspaceSectionMobile, themeStyles.ph5]}>
                    <QRShareWithDownload
                        ref={qrCodeRef}
                        url={url}
                        title={title}
                        subtitle={subtitle}
                        logo={logo}
                        logoRatio={logo === expensifyLogo ? CONST.QR.EXPENSIFY_LOGO_SIZE_RATIO : CONST.QR.DEFAULT_LOGO_SIZE_RATIO}
                        logoMarginRatio={logo === expensifyLogo ? CONST.QR.EXPENSIFY_LOGO_MARGIN_RATIO : CONST.QR.DEFAULT_LOGO_MARGIN_RATIO}
                        svgLogo={svgLogo}
                        svgLogoFillColor={svgLogoFillColor}
                        logoBackgroundColor={logoBackgroundColor}
                    />
                </View>

                {!shouldShowQRCodeOnly && (
                    <View style={themeStyles.mt9}>
                        <ContextMenuItem
                            sentryLabel={CONST.SENTRY_LABEL.SHARE_CODE.COPY_BUTTON}
                            isAnonymousAction
                            text={translate('qrCodes.copy')}
                            icon={icons.Copy}
                            successIcon={icons.Checkmark}
                            successText={translate('qrCodes.copied')}
                            onPress={() => Clipboard.setString(url)}
                            shouldLimitWidth={false}
                        />
                        {/* Remove this platform specific condition once https://github.com/Expensify/App/issues/19834 is done.
                        We shouldn't introduce platform specific code in our codebase.
                        This is a temporary solution while Web is not supported for the QR code download feature */}
                        {shouldAllowDownloadQRCode && (
                            <MenuItem.Root
                                onPress={() => qrCodeRef.current?.download?.()}
                                sentryLabel={CONST.SENTRY_LABEL.SHARE_CODE.DOWNLOAD_BUTTON}
                            >
                                <MenuItem.Row>
                                    <MenuItem.Leading>
                                        <MenuItem.Icon src={icons.Download} />
                                    </MenuItem.Leading>
                                    <MenuItem.Content>
                                        <MenuItem.Title>{translate('common.download')}</MenuItem.Title>
                                    </MenuItem.Content>
                                </MenuItem.Row>
                            </MenuItem.Root>
                        )}

                        <MenuItemNavigation
                            sentryLabel={CONST.SENTRY_LABEL.SHARE_CODE.REFERRAL_ITEM}
                            title={translate(`referralProgram.${CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SHARE_CODE}.buttonText`)}
                            icon={icons.Cash}
                            onPress={() => {
                                Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.REFERRAL_DETAILS.getRoute(CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SHARE_CODE)));
                            }}
                        />
                    </View>
                )}
            </ScrollView>
        </ScreenWrapper>
    );
}

export default ShareCodePage;
