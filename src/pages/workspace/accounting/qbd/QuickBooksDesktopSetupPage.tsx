import ActivityIndicator from '@components/ActivityIndicator';
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import Button from '@components/Button';
import CopyTextToClipboard from '@components/CopyTextToClipboard';
import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import Icon from '@components/Icon';
import ImageSVG from '@components/ImageSVG';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';

import useEnvironment from '@hooks/useEnvironment';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import {isConnectionInProgress, setConnectionError, syncConnection} from '@userActions/connections';
import {getQuickbooksDesktopCodatSetupLink} from '@userActions/connections/QuickbooksDesktop';
import {enablePolicyTaxes} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

type RequireQuickBooksDesktopModalProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_DESKTOP_SETUP_REQUIRED_DEVICE_MODAL>;

function RequireQuickBooksDesktopModal({route, navigation}: RequireQuickBooksDesktopModalProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const {environmentURL} = useEnvironment();
    const illustrations = useMemoizedLazyIllustrations(['BrokenMagnifyingGlass', 'LaptopWithSecondScreenSync']);
    const policyID: string = route.params.policyID;
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const [connectionSyncProgress] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${policyID}`);
    const [hasError, setHasError] = useState(false);
    const [codatSetupLink, setCodatSetupLink] = useState<string>('');
    const hasResultOfFetchingSetupLink = !!codatSetupLink || hasError;

    const fetchSetupLink = () => {
        setHasError(false);

        getQuickbooksDesktopCodatSetupLink(policyID).then((response) => {
            if (!response?.jsonCode) {
                return;
            }

            if (response.jsonCode === CONST.JSON_CODE.SUCCESS) {
                setCodatSetupLink(String(response?.setupUrl ?? ''));
            } else {
                setConnectionError(policyID, CONST.POLICY.CONNECTIONS.NAME.QBD, translate('workspace.qbd.setupPage.setupErrorTitle'));
                setHasError(true);
            }
        });
    };

    useEffect(() => {
        // Since QBD doesn't support Taxes, we should disable them from the LHN when connecting to QBD
        enablePolicyTaxes(policyID, false, isVendorMatchingBetaEnabled, {});

        fetchSetupLink();
        // disabling this rule, as we want this to run only on the first render
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useNetwork({
        onReconnect: () => {
            if (hasResultOfFetchingSetupLink) {
                return;
            }
            fetchSetupLink();
        },
    });

    const shouldShowError = hasError;

    const startFirstSync = () => {
        if (navigation.isFocused()) {
            Navigation.navigate(ROUTES.POLICY_ACCOUNTING_QUICKBOOKS_DESKTOP_TRIGGER_FIRST_SYNC.getRoute(policyID));
            return;
        }

        // On a busy device the user can leave before this runs. The page that starts the sync would take them to the connections, so the sync starts here instead
        if (!isConnectionInProgress(connectionSyncProgress, policy)) {
            syncConnection(policy, CONST.POLICY.CONNECTIONS.NAME.QBD, true);
        }
    };

    const children = (
        <>
            {shouldShowError && (
                <View style={[styles.flex1, styles.justifyContentCenter, styles.alignItemsCenter, styles.ph5, styles.mb9]}>
                    <Icon
                        src={illustrations.BrokenMagnifyingGlass}
                        width={116}
                        height={168}
                    />
                    <Text style={[styles.textHeadlineLineHeightXXL, styles.mt3]}>{translate('workspace.qbd.setupPage.setupErrorTitle')}</Text>
                    <View style={[styles.renderHTML, styles.ph5, styles.mv3]}>
                        <RenderHTML html={translate('workspace.qbd.setupPage.setupErrorBody', `${environmentURL}/${ROUTES.CONCIERGE}`)} />
                    </View>
                </View>
            )}
            {!shouldShowError && (
                <View style={[styles.flex1, styles.ph5]}>
                    <View style={[styles.alignSelfCenter, styles.computerIllustrationContainer, styles.pv6]}>
                        <ImageSVG src={illustrations.LaptopWithSecondScreenSync} />
                    </View>

                    <Text style={[styles.textHeadlineH1, styles.pt5]}>{translate('workspace.qbd.setupPage.title')}</Text>
                    <Text style={[styles.textSupporting, styles.textNormal, styles.pt4]}>{translate('workspace.qbd.setupPage.body')}</Text>
                    <View style={[styles.qbdSetupLinkBox, styles.mt5]}>
                        {!hasResultOfFetchingSetupLink ? (
                            <ActivityIndicator />
                        ) : (
                            <CopyTextToClipboard
                                text={codatSetupLink}
                                textStyles={[styles.textSupporting]}
                            />
                        )}
                    </View>
                    <FixedFooter
                        style={[styles.mtAuto, styles.ph0]}
                        addBottomSafeAreaPadding
                    >
                        <Button
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.QBD.SETUP_DONE}
                            variant={CONST.BUTTON_VARIANT.SUCCESS}
                            onPress={startFirstSync}
                            shouldShowLoadingImmediatelyOnPress
                            size={CONST.BUTTON_SIZE.LARGE}
                        >
                            <Button.KeyboardShortcut />
                            <Button.Text>{translate('common.done')}</Button.Text>
                        </Button>
                    </FixedFooter>
                </View>
            )}
        </>
    );

    return (
        <ScreenWrapper
            shouldEnablePickerAvoiding={false}
            shouldShowOfflineIndicatorInWideScreen
            testID="RequireQuickBooksDesktopModal"
        >
            <HeaderWithBackButtonAndTitle title={translate('workspace.qbd.qbdSetup')} />
            {hasResultOfFetchingSetupLink ? children : <FullPageOfflineBlockingView addBottomSafeAreaPadding>{children}</FullPageOfflineBlockingView>}
        </ScreenWrapper>
    );
}

export default RequireQuickBooksDesktopModal;
