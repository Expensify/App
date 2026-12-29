import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import ScreenWrapper from '@components/ScreenWrapper';
import Switch from '@components/Switch';
import Text from '@components/Text';
import type {WithCurrentUserPersonalDetailsProps} from '@components/withCurrentUserPersonalDetails';
import withCurrentUserPersonalDetails from '@components/withCurrentUserPersonalDetails';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import {updateAutomaticTimezone} from '@userActions/PersonalDetails';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {SelectedTimezone, Timezone} from '@src/types/onyx/PersonalDetails';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import React from 'react';
import {View} from 'react-native';

type TimezoneInitialPageProps = WithCurrentUserPersonalDetailsProps;

function TimezoneInitialPage({currentUserPersonalDetails}: TimezoneInitialPageProps) {
    const styles = useThemeStyles();
    const timezone: Timezone = currentUserPersonalDetails?.timezone ?? CONST.DEFAULT_TIME_ZONE;

    const {translate} = useLocalize();

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Intl.DateTimeFormat returns a runtime string that may not be in the static TIMEZONES union, and automatic timezone updates keep the device value as-is.
    const currentTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone as SelectedTimezone;

    return (
        <ScreenWrapper testID="TimezoneInitialPage">
            <HeaderWithBackButtonAndTitle title={translate('timezonePage.timezone')} />
            <View style={styles.flex1}>
                <View style={[styles.ph5]}>
                    <Text style={[styles.mb5]}>{translate('timezonePage.isShownOnProfile')}</Text>
                    <View style={[styles.flexRow, styles.mb5, styles.mr2, styles.alignItemsCenter, styles.justifyContentBetween]}>
                        <Text
                            style={[styles.flexShrink1, styles.mr2]}
                            accessible={false}
                            aria-hidden
                        >
                            {translate('timezonePage.getLocationAutomatically')}
                        </Text>
                        <Switch
                            accessibilityLabel={translate('timezonePage.getLocationAutomatically')}
                            sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.TIMEZONE_AUTOMATIC_SWITCH}
                            isOn={!!timezone.automatic}
                            onToggle={(isAutomatic: boolean) => {
                                // Updates setting for automatic timezone selection.
                                // Note: If we are updating automatically, we'll immediately calculate the user's timezone.
                                updateAutomaticTimezone(
                                    {
                                        automatic: isAutomatic,
                                        selected: isAutomatic && !isEmptyObject(currentTimezone) ? currentTimezone : timezone.selected,
                                    },
                                    currentUserPersonalDetails.accountID,
                                );
                            }}
                        />
                    </View>
                </View>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.TIMEZONE_SELECT}
                    name={translate('timezonePage.timezone')}
                    onPress={() => Navigation.navigate(ROUTES.SETTINGS_TIMEZONE_SELECT)}
                    linkRoute={ROUTES.SETTINGS_TIMEZONE_SELECT}
                    isDisabled={!!timezone.automatic}
                    value={timezone.selected}
                />
            </View>
        </ScreenWrapper>
    );
}

export default withCurrentUserPersonalDetails(TimezoneInitialPage);
