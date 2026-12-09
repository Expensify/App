import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ImageSVG from '@components/ImageSVG';
import MenuItem from '@components/MenuItem';
import {useSession} from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons, useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useSingleExecution from '@hooks/useSingleExecution';
import useThemeStyles from '@hooks/useThemeStyles';

import {openExternalLink} from '@libs/actions/Link';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';
import {View} from 'react-native';

type BusinessCentralPrerequisitesPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_PREREQUISITES>;

function BusinessCentralPrerequisitesPage({route}: BusinessCentralPrerequisitesPageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['Task']);
    const illustrations = useMemoizedLazyIllustrations(['Computer']);
    const session = useSession();
    const {isExecuting, singleExecution} = useSingleExecution();
    const policyID: string = route.params.policyID;

    return (
        <ScreenWrapper
            shouldEnablePickerAvoiding={false}
            shouldShowOfflineIndicatorInWideScreen
            testID="BusinessCentralPrerequisitesPage"
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <HeaderWithBackButtonAndTitle title={translate('workspace.businessCentral.businessCentralSetup')} />
            <ScrollView>
                <View style={[styles.alignSelfCenter, styles.computerIllustrationContainer]}>
                    <ImageSVG src={illustrations.Computer} />
                </View>

                <Text style={[styles.textHeadlineH1, styles.p5, styles.p6]}>{translate('workspace.businessCentral.prerequisitesTitle')}</Text>
                <MenuItem.Root
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL.PREREQUISITES_FOLLOW_STEPS}
                    isDisabled={isExecuting}
                    onPress={callIfAuthenticated(
                        singleExecution(() => openExternalLink(CONST.BUSINESS_CENTRAL_HELP_URL)),
                        session,
                    )}
                >
                    <MenuItem.Row>
                        <MenuItem.Leading>
                            <MenuItem.Icon src={icons.Task} />
                        </MenuItem.Leading>
                        <MenuItem.Content>
                            <MenuItem.Title numberOfLines={3}>{translate('workspace.businessCentral.followSteps')}</MenuItem.Title>
                        </MenuItem.Content>
                        <MenuItem.Trailing>
                            <MenuItem.ExternalLink link={CONST.BUSINESS_CENTRAL_HELP_URL} />
                        </MenuItem.Trailing>
                    </MenuItem.Row>
                </MenuItem.Root>
            </ScrollView>
            <FixedFooter
                style={[styles.mtAuto]}
                addBottomSafeAreaPadding
            >
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL.PREREQUISITES_NEXT}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    onPress={() => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_BUSINESS_CENTRAL_SETUP.getRoute(policyID))}
                    size={CONST.BUTTON_SIZE.LARGE}
                >
                    <Button.KeyboardShortcut />
                    <Button.Text>{translate('common.next')}</Button.Text>
                </Button>
            </FixedFooter>
        </ScreenWrapper>
    );
}

export default BusinessCentralPrerequisitesPage;
