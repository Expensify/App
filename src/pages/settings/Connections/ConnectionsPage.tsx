/**
 * Lists the Gmail accounts the current user connected for receipt sync, with their sync status and a way to remove each.
 */
import Button from '@components/Button';
import HeaderCentralPane from '@components/Header/composed/HeaderCentralPane';
import MenuItem from '@components/MenuItem';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Section from '@components/Section';

import useConfirmModal from '@hooks/useConfirmModal';
import useDocumentTitle from '@hooks/useDocumentTitle';
import {useMemoizedLazyExpensifyIcons, useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import {getGmailConnections} from '@libs/OAuthConnectionUtils';
import type {GmailConnection} from '@libs/OAuthConnectionUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import colors from '@styles/theme/colors';

import {disconnectGmail} from '@userActions/OAuthConnections';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import React from 'react';
import {View} from 'react-native';

import GmailAvatar from './GmailAvatar';
import GmailConnectionRow from './GmailConnectionRow';

function ConnectionsPage() {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {isBetaEnabled} = usePermissions();
    const {showConfirmModal} = useConfirmModal();
    const illustrations = useMemoizedLazyIllustrations(['ReceiptInLasso']);
    const icons = useMemoizedLazyExpensifyIcons(['Plus']);
    const [oauthConnections] = useOnyx(ONYXKEYS.NVP_PRIVATE_OAUTH_CONNECTIONS);
    const connections = getGmailConnections(oauthConnections);

    useDocumentTitle(translate('connectionsPage.title'));

    if (!isBetaEnabled(CONST.BETAS.RECEIPT_SYNC)) {
        return <NotFoundPage />;
    }

    const openConnectGmail = () => Navigation.navigate(ROUTES.SETTINGS_CONNECTIONS_CONNECT_GMAIL);

    const confirmRemoveConnection = (connection: GmailConnection) => {
        showConfirmModal({
            title: translate('connectionsPage.gmail.removeConnectionTitle'),
            prompt: translate('connectionsPage.gmail.removeConnectionPrompt', connection.id),
            confirmText: translate('connectionsPage.gmail.removeConnection'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        }).then(({action}) => {
            if (action !== ModalActions.CONFIRM) {
                return;
            }
            disconnectGmail(connection.connectionID);
        });
    };

    return (
        <ScreenWrapper
            testID="ConnectionsPage"
            includeSafeAreaPaddingBottom={false}
            shouldEnablePickerAvoiding={false}
            shouldShowOfflineIndicatorInWideScreen
        >
            {({safeAreaPaddingBottomStyle}) => (
                <>
                    <HeaderCentralPane
                        title={translate('connectionsPage.title')}
                        shouldDisplaySearchRouter
                    />
                    <ScrollView contentContainerStyle={styles.pt3}>
                        <View style={[styles.flex1, shouldUseNarrowLayout ? styles.workspaceSectionMobile : styles.workspaceSection, safeAreaPaddingBottomStyle]}>
                            <Section
                                title={translate('connectionsPage.title')}
                                isCentralPane
                                titleStyles={styles.accountSettingsSectionTitle}
                                childrenStyles={styles.pt3}
                                illustrationContainerStyle={styles.cardSectionIllustrationContainer}
                                illustrationBackgroundColor={colors.ice700}
                                illustration={illustrations.ReceiptInLasso}
                                illustrationStyle={styles.connectionsStaticIllustration}
                            >
                                {connections.length ? (
                                    <>
                                        {connections.map((connection) => (
                                            <GmailConnectionRow
                                                key={connection.connectionID}
                                                connection={connection}
                                                onRemove={confirmRemoveConnection}
                                            />
                                        ))}
                                        <MenuItemSectionRoot
                                            onPress={openConnectGmail}
                                            sentryLabel={CONST.SENTRY_LABEL.SETTINGS_CONNECTIONS.ADD_CONNECTION}
                                        >
                                            <MenuItem.Row>
                                                <MenuItem.Icon src={icons.Plus} />
                                                <MenuItem.Content>
                                                    <MenuItem.Title>{translate('connectionsPage.addConnection')}</MenuItem.Title>
                                                </MenuItem.Content>
                                            </MenuItem.Row>
                                        </MenuItemSectionRoot>
                                    </>
                                ) : (
                                    <MenuItemSectionRoot shouldBeAccessible={false}>
                                        <MenuItem.Row>
                                            <MenuItem.Leading>
                                                <GmailAvatar />
                                            </MenuItem.Leading>
                                            <MenuItem.Content>
                                                <MenuItem.Title>{translate('connectionsPage.gmail.title')}</MenuItem.Title>
                                                <MenuItem.Description>{translate('connectionsPage.gmail.description')}</MenuItem.Description>
                                            </MenuItem.Content>
                                            <MenuItem.Trailing>
                                                <Button
                                                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                                                    size={CONST.BUTTON_SIZE.SMALL}
                                                    onPress={openConnectGmail}
                                                    sentryLabel={CONST.SENTRY_LABEL.SETTINGS_CONNECTIONS.GMAIL_CONNECT}
                                                >
                                                    <Button.Text>{translate('connectionsPage.gmail.connect')}</Button.Text>
                                                </Button>
                                            </MenuItem.Trailing>
                                        </MenuItem.Row>
                                    </MenuItemSectionRoot>
                                )}
                            </Section>
                        </View>
                    </ScrollView>
                </>
            )}
        </ScreenWrapper>
    );
}

export default ConnectionsPage;
