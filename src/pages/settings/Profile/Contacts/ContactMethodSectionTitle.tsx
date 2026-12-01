import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';

type ContactMethodSectionTitleProps = {
    /** The section's title */
    children: string;
};

function ContactMethodSectionTitle({children}: ContactMethodSectionTitleProps) {
    const styles = useThemeStyles();

    return (
        <Text
            variant="labelStrong"
            style={[styles.ph5, styles.pt4, styles.pb2]}
        >
            {children}
        </Text>
    );
}

export default ContactMethodSectionTitle;
