import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import RenderHTML from '@components/RenderHTML';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {hasOwnKey} from '@libs/ObjectUtils';
import Parser from '@libs/Parser';

import NetSuiteTokenAuthenticationLink from '@pages/workspace/accounting/netsuite/NetSuiteTokenInput/NetSuiteTokenAuthenticationLink';
import type {CustomSubPageTokenInputProps} from '@pages/workspace/accounting/netsuite/types';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';

import React from 'react';
import {View} from 'react-native';

function NetSuiteTokenSetupContent({onNext, currentPageName, policyID, shouldShowTokenAuthenticationLink}: CustomSubPageTokenInputProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    const stepKeys = CONST.NETSUITE_CONFIG.TOKEN_INPUT.STEP_KEYS;
    const currentStepKey = currentPageName && hasOwnKey(stepKeys, currentPageName) ? stepKeys[currentPageName] : undefined;

    // The page name comes from the URL, so its step may have no text; show the path then, as translate() does in production
    const titlePath = `workspace.netsuite.tokenInput.formSteps.${currentStepKey}.title`;
    const descriptionPath = `workspace.netsuite.tokenInput.formSteps.${currentStepKey}.description`;
    const title = IntlStore.hasTranslation(titlePath) ? translate(titlePath) : titlePath;
    const description = IntlStore.hasTranslation(descriptionPath) ? translate(descriptionPath) : descriptionPath;

    return (
        <View style={styles.flex1}>
            <Text style={[styles.textHeadlineLineHeightXXL, styles.ph5, styles.mb3]}>{title}</Text>
            <View style={[styles.mb3, styles.ph5]}>
                {/* On Android, RenderHTML renders with no height in this layout unless a row container wraps it */}
                <View style={styles.flexRow}>
                    <RenderHTML html={`<comment><muted-text>${Parser.replace(description)}</muted-text></comment>`} />
                </View>
                {shouldShowTokenAuthenticationLink && (
                    <NetSuiteTokenAuthenticationLink
                        policyID={policyID}
                        style={styles.mt4}
                    />
                )}
            </View>
            <FixedFooter style={[styles.mtAuto]}>
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.TOKEN_SETUP_NEXT}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    size={CONST.BUTTON_SIZE.LARGE}
                    style={[styles.w100]}
                    onPress={onNext}
                >
                    <Button.Text>{translate('common.next')}</Button.Text>
                </Button>
            </FixedFooter>
        </View>
    );
}

export default NetSuiteTokenSetupContent;
