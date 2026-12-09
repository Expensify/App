/** Lists the directors of an Australian company, so they're saved with the owner step before the signers are asked for their details. */
import Button from '@components/Button';
import DotIndicatorMessage from '@components/DotIndicatorMessage';
import MenuItemAvatarNavigation from '@components/MenuItem/presets/MenuItemAvatarNavigation';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';
import useThemeStyles from '@hooks/useThemeStyles';

import isCompanyDirectorComplete from '@pages/ReimbursementAccount/NonUSD/utils/isCompanyDirectorComplete';

import CONST from '@src/CONST';
import type {CorpayCompanyDirector} from '@src/types/onyx/ReimbursementAccount';

import React, {useState} from 'react';
import {View} from 'react-native';

type CompanyDirectorsListProps = {
    directors: CorpayCompanyDirector[];

    /** Called with the position of the pressed director in the list */
    onSelectDirector: (index: number) => void;

    onAddDirector: () => void;

    /** Called once every director has all the required details */
    onConfirm: () => void;
};

function CompanyDirectorsList({directors, onSelectDirector, onAddDirector, onConfirm}: CompanyDirectorsListProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {paddingBottom: safeAreaInsetPaddingBottom} = useSafeAreaPaddings();
    const [error, setError] = useState('');

    const canAddDirector = directors.length < CONST.NON_USD_BANK_ACCOUNT.BENEFICIAL_OWNER_INFO_STEP.MAX_COMPANY_DIRECTORS;

    const confirmDirectors = () => {
        if (directors.length === 0) {
            setError(translate('ownershipInfoStep.error.addAtLeastOneDirector'));
            return;
        }
        if (!directors.every(isCompanyDirectorComplete)) {
            setError(translate('ownershipInfoStep.error.directorMissingDetails'));
            return;
        }
        onConfirm();
    };

    return (
        <ScrollView
            style={styles.pt0}
            contentContainerStyle={[
                styles.flexGrow1,
                {
                    paddingBottom: safeAreaInsetPaddingBottom + styles.pb5.paddingBottom,
                },
            ]}
        >
            <Text style={[styles.textHeadlineLineHeightXXL, styles.ph5]}>{translate('ownershipInfoStep.companyDirectors')}</Text>
            <Text style={[styles.p5, styles.textSupporting]}>{translate('ownershipInfoStep.companyDirectorsDescription')}</Text>
            {directors.map((director, index) => (
                <MenuItemAvatarNavigation
                    sentryLabel={CONST.SENTRY_LABEL.CORPAY_ONBOARDING.EDIT_COMPANY_DIRECTOR}
                    // Directors have no ID, and their position only changes when one is removed, which remounts the list
                    // eslint-disable-next-line react/no-array-index-key
                    key={index}
                    title={director.FullName}
                    description={isCompanyDirectorComplete(director) ? director.JobTitle : translate('ownershipInfoStep.directorMissingDetails')}
                    accountID={CONST.DEFAULT_NUMBER_ID}
                    forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                    onPress={() => onSelectDirector(index)}
                />
            ))}
            {canAddDirector && (
                <View style={[styles.ph5, styles.mt3]}>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.CORPAY_ONBOARDING.ADD_COMPANY_DIRECTOR}
                        onPress={onAddDirector}
                    >
                        <Button.Text>{translate('ownershipInfoStep.addDirector')}</Button.Text>
                    </Button>
                </View>
            )}
            <View style={[styles.ph5, styles.mt5, styles.flexGrow1, styles.justifyContentEnd]}>
                {!!error && (
                    <DotIndicatorMessage
                        textStyles={[styles.formError]}
                        type="error"
                        messages={{error}}
                    />
                )}
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.CORPAY_ONBOARDING.CONFIRM_COMPANY_DIRECTORS}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    size={CONST.BUTTON_SIZE.LARGE}
                    style={styles.w100}
                    onPress={confirmDirectors}
                >
                    <Button.Text>{translate('common.continue')}</Button.Text>
                </Button>
            </View>
        </ScrollView>
    );
}

export default CompanyDirectorsList;
