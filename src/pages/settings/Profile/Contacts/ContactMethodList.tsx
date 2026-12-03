/**
 * The account's contact methods, with the default first and the one that gets action-required alerts next.
 */
import RenderHTML from '@components/RenderHTML';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {expensifyLoginsSelector, getContactMethodListOptions} from '@libs/UserUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import {emailSelector} from '@src/selectors/Session';

import React from 'react';
import {View} from 'react-native';

import ContactMethodRow from './ContactMethodRow';
import ContactMethodSectionTitle from './ContactMethodSectionTitle';

function ContactMethodList() {
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {selector: expensifyLoginsSelector});
    const [defaultEmail] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const [savedAlertContactMethod] = useOnyx(ONYXKEYS.NVP_PRIVATE_ALERT_LOGIN);
    const backTo = useDynamicBackPath(DYNAMIC_ROUTES.CONTACT_METHODS.path);

    const options = getContactMethodListOptions(translate, formatPhoneNumber, loginList, defaultEmail, savedAlertContactMethod);
    if (options.length === 0) {
        return null;
    }

    return (
        <>
            <ContactMethodSectionTitle>{translate('contacts.yourContactMethods')}</ContactMethodSectionTitle>
            <View style={[styles.ph5, styles.pb2, styles.flexRow, styles.flexWrap]}>
                <RenderHTML html={translate('contacts.alertsHelpText')} />
            </View>
            {options.map((option) => (
                <ContactMethodRow
                    key={option.partnerUserID}
                    contactMethod={option}
                    backTo={backTo}
                />
            ))}
        </>
    );
}

export default ContactMethodList;
