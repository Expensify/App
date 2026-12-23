/** Shared layout of the fraud report outcome screens: a header, a centered illustration with text, and a footer ending with "Got it" */
import Button from '@components/Button';
import Header from '@components/Header';
import HTMLSubtitle from '@components/MultifactorAuthentication/components/OutcomeScreen/HTMLSubtitle';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

type FraudReportOutcomeScreenProps = {
    /** Title shown in the header */
    title: string;

    /** Closes the outcome screen */
    onClose: () => void;

    /** Test ID of the screen */
    testID: string;

    /** The screen's content and footer */
    children: ReactNode;
};

function FraudReportOutcomeScreenBase({title, onClose, testID, children}: FraudReportOutcomeScreenProps) {
    return (
        <ScreenWrapper testID={testID}>
            <Header>
                <Header.BackButton onPress={onClose} />
                <Header.Title title={title} />
            </Header>
            {children}
        </ScreenWrapper>
    );
}

type FraudReportOutcomeContentProps = {
    /** Heading below the illustration */
    heading: string;

    /** HTML text below the heading */
    subtitleHTML: string;

    /** Illustration of the card */
    children: ReactNode;
};

function FraudReportOutcomeContent({heading, subtitleHTML, children}: FraudReportOutcomeContentProps) {
    const styles = useThemeStyles();

    return (
        <ScrollView
            style={styles.flex1}
            contentContainerStyle={[styles.flexGrow1, styles.justifyContentCenter, styles.alignItemsCenter, styles.ph5]}
        >
            <View style={styles.mb5}>{children}</View>
            <Text style={[styles.notFoundTextHeader, styles.mb2]}>{heading}</Text>
            <HTMLSubtitle htmlString={subtitleHTML} />
        </ScrollView>
    );
}

type FraudReportOutcomeFooterProps = {
    /** Closes the outcome screen from the "Got it" button */
    onConfirm: () => void;

    /** Buttons shown above "Got it" */
    children?: ReactNode;
};

function FraudReportOutcomeFooter({onConfirm, children}: FraudReportOutcomeFooterProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    return (
        <View style={[styles.m5, styles.mt0, styles.gap3]}>
            {children}
            <Button
                size={CONST.BUTTON_SIZE.LARGE}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                onPress={onConfirm}
                sentryLabel={CONST.SENTRY_LABEL.MULTIFACTOR_AUTHENTICATION.REVIEW_TRANSACTION_OUTCOME_CONFIRM}
            >
                <Button.Text>{translate('common.buttonConfirm')}</Button.Text>
            </Button>
        </View>
    );
}

FraudReportOutcomeScreenBase.displayName = 'FraudReportOutcomeScreen';
FraudReportOutcomeContent.displayName = 'FraudReportOutcomeScreen.Content';
FraudReportOutcomeFooter.displayName = 'FraudReportOutcomeScreen.Footer';

const FraudReportOutcomeScreen = Object.assign(FraudReportOutcomeScreenBase, {
    Content: FraudReportOutcomeContent,
    Footer: FraudReportOutcomeFooter,
});

export default FraudReportOutcomeScreen;
