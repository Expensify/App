/**
 * The account's contact methods, with the default first and the one that gets action-required alerts next.
 */
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useOnyxState from '@hooks/useOnyxState';

import {expensifyLoginsSelector, getContactMethodListOptions} from '@libs/UserUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import {emailSelector} from '@src/selectors/Session';

import React from 'react';

import ContactMethodRow from './ContactMethodRow';
import ContactMethodSectionTitle from './ContactMethodSectionTitle';

function ContactMethodList() {
    const {translate, formatPhoneNumber} = useLocalize();
    const backTo = useDynamicBackPath(DYNAMIC_ROUTES.CONTACT_METHODS.path);

    const options = useOnyxState((state) =>
        getContactMethodListOptions(
            translate,
            formatPhoneNumber,
            expensifyLoginsSelector(state[ONYXKEYS.LOGINS]),
            emailSelector(state[ONYXKEYS.SESSION]),
            state[ONYXKEYS.NVP_WHATSAPP_PHONES],
        ),
    );
    if (options.length === 0) {
        return null;
    }

    return (
        <>
            <ContactMethodSectionTitle>{translate('contacts.yourContactMethods')}</ContactMethodSectionTitle>
            {options.map((option) => (
                <ContactMethodRow
                    key={option.isWhatsApp ? `${option.partnerUserID}_whatsapp` : option.partnerUserID}
                    contactMethod={option}
                    backTo={backTo}
                />
            ))}
        </>
    );
}

export default ContactMethodList;
