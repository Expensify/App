import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ImageSVG from '@components/ImageSVG';
import MenuItem from '@components/MenuItem';
import {useSession} from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useMemoizedLazyExpensifyIcons, useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useSingleExecution from '@hooks/useSingleExecution';
import useThemeStyles from '@hooks/useThemeStyles';

import {openExternalLink} from '@libs/actions/Link';
import fileDownload from '@libs/fileDownload';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';
import {View} from 'react-native';

type DynamicSageIntacctPrerequisitesPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_SAGE_INTACCT_PREREQUISITES>;

function DynamicSageIntacctPrerequisitesPage({route}: DynamicSageIntacctPrerequisitesPageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['Download', 'Task']);
    const illustrations = useMemoizedLazyIllustrations(['Computer']);
    const session = useSession();
    const {isExecuting, singleExecution} = useSingleExecution();
    const policyID: string = route.params.policyID;
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.SAGE_INTACCT_PREREQUISITES.path);

    const navigateToEnterCredentials = () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_SAGE_INTACCT_ENTER_CREDENTIALS.getRoute(policyID));

    return (
        <ScreenWrapper
            shouldEnablePickerAvoiding={false}
            shouldShowOfflineIndicatorInWideScreen
            testID="SageIntacctPrerequisitesPage"
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <HeaderWithBackButtonAndTitle
                title={translate('workspace.intacct.sageIntacctSetup')}
                onBackButtonPress={() => Navigation.goBack(backPath)}
            />
            <ScrollView>
                <View style={[styles.alignSelfCenter, styles.computerIllustrationContainer]}>
                    <ImageSVG src={illustrations.Computer} />
                </View>

                <Text style={[styles.textHeadlineH1, styles.p5, styles.p6]}>{translate('workspace.intacct.prerequisitesTitle')}</Text>
                <MenuItem.Root
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.SAGE_INTACCT.PREREQUISITES_DOWNLOAD_PACKAGE}
                    isDisabled={isExecuting}
                    onPress={callIfAuthenticated(
                        singleExecution(() => {
                            fileDownload(translate, CONST.EXPENSIFY_PACKAGE_FOR_SAGE_INTACCT, CONST.EXPENSIFY_PACKAGE_FOR_SAGE_INTACCT_FILE_NAME, '', true);
                        }),
                        session,
                    )}
                >
                    <MenuItem.Row>
                        <MenuItem.Leading>
                            <MenuItem.Icon src={icons.Download} />
                        </MenuItem.Leading>
                        <MenuItem.Content>
                            <MenuItem.Title numberOfLines={2}>{translate('workspace.intacct.downloadExpensifyPackage')}</MenuItem.Title>
                        </MenuItem.Content>
                        <MenuItem.Trailing>
                            <MenuItem.ExternalLink link={CONST.EXPENSIFY_PACKAGE_FOR_SAGE_INTACCT} />
                        </MenuItem.Trailing>
                    </MenuItem.Row>
                </MenuItem.Root>
                <MenuItem.Root
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.SAGE_INTACCT.PREREQUISITES_FOLLOW_STEPS}
                    isDisabled={isExecuting}
                    onPress={callIfAuthenticated(
                        singleExecution(() => openExternalLink(CONST.HOW_TO_CONNECT_TO_SAGE_INTACCT)),
                        session,
                    )}
                >
                    <MenuItem.Row>
                        <MenuItem.Leading>
                            <MenuItem.Icon src={icons.Task} />
                        </MenuItem.Leading>
                        <MenuItem.Content>
                            <MenuItem.Title numberOfLines={3}>{translate('workspace.intacct.followSteps')}</MenuItem.Title>
                        </MenuItem.Content>
                        <MenuItem.Trailing>
                            <MenuItem.ExternalLink link={CONST.HOW_TO_CONNECT_TO_SAGE_INTACCT} />
                        </MenuItem.Trailing>
                    </MenuItem.Row>
                </MenuItem.Root>
            </ScrollView>
            <FixedFooter
                style={[styles.mtAuto]}
                addBottomSafeAreaPadding
            >
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.SAGE_INTACCT.PREREQUISITES_NEXT}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    onPress={navigateToEnterCredentials}
                    size={CONST.BUTTON_SIZE.LARGE}
                >
                    <Button.KeyboardShortcut />
                    <Button.Text>{translate('common.next')}</Button.Text>
                </Button>
            </FixedFooter>
        </ScreenWrapper>
    );
}

export default DynamicSageIntacctPrerequisitesPage;
