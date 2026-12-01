/**
 * The account's contact methods, split into the one that gets action-required alerts and the others.
 */
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {expensifyLoginsSelector, getContactMethodSections} from '@libs/UserUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import {emailSelector} from '@src/selectors/Session';

import React from 'react';
import {View} from 'react-native';

import ContactMethodRow from './ContactMethodRow';
import ContactMethodSectionTitle from './ContactMethodSectionTitle';

type ContactMethodSectionsProps = {
    /** The screen the contact methods page goes back to */
    backTo: string;
};

function ContactMethodSections({backTo}: ContactMethodSectionsProps) {
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {selector: expensifyLoginsSelector});
    const [defaultEmail] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const [savedAlertContactMethod] = useOnyx(ONYXKEYS.NVP_PRIVATE_ALERT_LOGIN);

    const {alertOption, otherOptions} = getContactMethodSections(translate, formatPhoneNumber, loginList, defaultEmail, savedAlertContactMethod);

    return (
        <>
            {!!alertOption && (
                <>
                    <ContactMethodSectionTitle>{translate('contacts.alertContactMethodTitle')}</ContactMethodSectionTitle>
                    <ContactMethodRow
                        contactMethod={alertOption}
                        backTo={backTo}
                    />
                </>
            )}
            {otherOptions.length > 0 && (
                <>
                    {!!alertOption && <View style={styles.dividerLine} />}
                    <ContactMethodSectionTitle>{translate('contacts.otherContactMethods')}</ContactMethodSectionTitle>
                    {otherOptions.map((option) => (
                        <ContactMethodRow
                            key={option.partnerUserID}
                            contactMethod={option}
                            backTo={backTo}
                        />
                    ))}
                </>
            )}
        </>
    );
}

export default ContactMethodSections;
