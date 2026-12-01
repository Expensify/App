import FormAlertWithSubmitButton from '@components/FormAlertWithSubmitButton';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import RadioButtons from '@components/RadioButtons';
import ScreenWrapper from '@components/ScreenWrapper';
import SidePanelButton from '@components/SidePanel/SidePanelButton';
import Text from '@components/Text';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useNonPersonalCardList from '@hooks/useNonPersonalCardList';
import useOnyx from '@hooks/useOnyx';
import usePressLoading from '@hooks/usePressLoading';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ReplacementReason} from '@libs/actions/Card';
import {setErrors} from '@libs/actions/FormActions';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getFormattedAddress} from '@libs/PersonalDetailsUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/PersonalDetailsForm';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

const OPTIONS_KEYS = {
    DAMAGED: 'damaged',
    STOLEN: 'stolen',
} satisfies Record<string, ReplacementReason>;

type Option = {
    key: ReplacementReason;
    label: TranslationPaths;
};

/** Options for reason selector */
const OPTIONS: Option[] = [
    {
        key: OPTIONS_KEYS.DAMAGED,
        label: 'reportCardLostOrDamaged.cardDamaged',
    },
    {
        key: OPTIONS_KEYS.STOLEN,
        label: 'reportCardLostOrDamaged.cardLostOrStolen',
    },
];

type ReportCardLostPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.DYNAMIC_REPORT_CARD_LOST_OR_DAMAGED>;

function ReportCardLostPage({
    route: {
        params: {cardID = ''},
    },
}: ReportCardLostPageProps) {
    const styles = useThemeStyles();

    const {translate} = useLocalize();

    const [formData] = useOnyx(ONYXKEYS.FORMS.REPORT_PHYSICAL_CARD_FORM);
    const cardList = useNonPersonalCardList();
    const [privatePersonalDetails] = useOnyx(ONYXKEYS.PRIVATE_PERSONAL_DETAILS);

    const [reason, setReason] = useState<Option>();
    const [isReasonConfirmed, setIsReasonConfirmed] = useState(false);
    const [shouldShowAddressError, setShouldShowAddressError] = useState(false);
    const [shouldShowReasonError, setShouldShowReasonError] = useState(false);
    const {isLoading, startWithLoading} = usePressLoading({isLoading: formData?.isLoading});

    const physicalCard = cardList?.[cardID];
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.WALLET_CARD_REPORT_LOST_OR_DAMAGED.path);

    const {paddingBottom} = useSafeAreaPaddings();

    const formattedAddress = getFormattedAddress(privatePersonalDetails ?? {});

    useEffect(() => {
        if (formData?.isLoading && isEmptyObject(physicalCard?.errors)) {
            return;
        }

        setErrors(ONYXKEYS.FORMS.REPORT_PHYSICAL_CARD_FORM, physicalCard?.errors ?? {});
    }, [formData?.isLoading, physicalCard?.errors]);

    if (isEmptyObject(physicalCard) && !formData?.isLoading) {
        return <NotFoundPage />;
    }

    const handleSubmitFirstStep = () => {
        if (!reason) {
            setShouldShowReasonError(true);
            return;
        }

        setIsReasonConfirmed(true);
        setShouldShowAddressError(false);
        setShouldShowReasonError(false);
    };

    const handleSubmitSecondStep = () => {
        if (!formattedAddress) {
            setShouldShowAddressError(true);
            return;
        }
        startWithLoading(() => {
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WALLET_CARD_REPLACE_VALIDATE_CODE.getRoute(reason?.key ?? OPTIONS_KEYS.DAMAGED)));
        });
    };

    const handleOptionSelect = (value: string) => {
        const selectedOption = OPTIONS.find((o) => o.key === value);
        if (selectedOption) {
            setReason(selectedOption);
            setShouldShowReasonError(false);
        }
    };

    const handleBackButtonPress = () => {
        if (isReasonConfirmed) {
            setIsReasonConfirmed(false);
            return;
        }

        Navigation.goBack(backPath);
    };

    const isDamaged = reason?.key === OPTIONS_KEYS.DAMAGED;

    const radioItems = OPTIONS.map((option) => ({
        label: translate(option.label),
        value: option.key,
    }));

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom
            testID="ReportCardLostPage"
        >
            <HeaderWithBackButtonAndTitle
                title={translate('reportCardLostOrDamaged.screenTitle')}
                onBackButtonPress={handleBackButtonPress}
            >
                <SidePanelButton />
            </HeaderWithBackButtonAndTitle>
            <View style={[styles.flex1, styles.justifyContentBetween, styles.pt3, !paddingBottom ? styles.pb5 : null]}>
                {isReasonConfirmed ? (
                    <>
                        <View>
                            <Text style={[styles.textHeadline, styles.mb3, styles.mh5]}>{translate('reportCardLostOrDamaged.confirmAddressTitle')}</Text>
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.EXPENSIFY_CARD_PAGE.REPORT_LOST_ADDRESS}
                                name={translate('reportCardLostOrDamaged.address')}
                                value={formattedAddress}
                                numberOfLinesValue={2}
                                onPress={() => Navigation.navigate(ROUTES.SETTINGS_PRIVATE_PERSONAL_DETAILS.getRoute(INPUT_IDS.ADDRESS_LINE_1))}
                                linkRoute={ROUTES.SETTINGS_PRIVATE_PERSONAL_DETAILS.getRoute(INPUT_IDS.ADDRESS_LINE_1)}
                                forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                            />
                            {isDamaged ? (
                                <Text style={[styles.mt3, styles.mh5]}>{translate('reportCardLostOrDamaged.cardDamagedInfo')}</Text>
                            ) : (
                                <Text style={[styles.mt3, styles.mh5]}>{translate('reportCardLostOrDamaged.cardLostOrStolenInfo')}</Text>
                            )}
                        </View>
                        <View style={styles.mh5}>
                            <FormAlertWithSubmitButton
                                sentryLabel={isDamaged ? CONST.SENTRY_LABEL.EXPENSIFY_CARD_PAGE.REPORT_LOST_SUBMIT.DAMAGED : CONST.SENTRY_LABEL.EXPENSIFY_CARD_PAGE.REPORT_LOST_SUBMIT.STOLEN}
                                isAlertVisible={shouldShowAddressError}
                                onSubmit={handleSubmitSecondStep}
                                message={translate('reportCardLostOrDamaged.addressError')}
                                shouldShowLoadingImmediatelyOnPress={false}
                                isLoading={isLoading}
                                buttonText={isDamaged ? translate('reportCardLostOrDamaged.shipNewCardButton') : translate('reportCardLostOrDamaged.deactivateCardButton')}
                            />
                        </View>
                    </>
                ) : (
                    <>
                        <View>
                            <Text style={[styles.textHeadline, styles.mh5]}>{translate('reportCardLostOrDamaged.reasonTitle')}</Text>
                            <RadioButtons
                                items={radioItems}
                                value={reason?.key}
                                onSelect={handleOptionSelect}
                            />
                        </View>
                        <View style={styles.mh5}>
                            <FormAlertWithSubmitButton
                                sentryLabel={CONST.SENTRY_LABEL.EXPENSIFY_CARD_PAGE.REPORT_LOST_NEXT}
                                isAlertVisible={shouldShowReasonError}
                                onSubmit={handleSubmitFirstStep}
                                message={translate('reportCardLostOrDamaged.reasonError')}
                                shouldShowLoadingImmediatelyOnPress={false}
                                buttonText={translate('reportCardLostOrDamaged.nextButtonLabel')}
                            />
                        </View>
                    </>
                )}
            </View>
        </ScreenWrapper>
    );
}

export default ReportCardLostPage;
