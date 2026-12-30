import {render, screen} from '@testing-library/react-native';

import CopyableTextField from '@components/Domain/CopyableTextField';

import CONST from '@src/CONST';

import React from 'react';

jest.mock('@components/CopyTextToClipboard', () => () => null);

const TOKEN = 'scim-token-1234';

describe('CopyableTextField', () => {
    it('masks its value when given a FullStory class', () => {
        // Given a secret value, like the Okta SCIM token
        // When the field renders with a mask
        render(
            <CopyableTextField
                value={TOKEN}
                forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
            />,
        );

        // Then the text holding the value is masked, and its label stays empty so it doesn't carry the secret (FullStory
        // records labels as they are), and screen readers read the text itself
        expect(screen.getByText(TOKEN).props.fsClass).toBe(CONST.FULLSTORY.CLASS.MASK);
        expect(screen.getByText(TOKEN).props.accessibilityLabel).toBe('');
    });

    it('leaves a public value without a class', () => {
        // Given a public value, like a domain verification record
        // When the field renders without a class
        render(<CopyableTextField value={TOKEN} />);

        // Then the text sets no class and follows its container, and is labeled with its value
        expect(screen.getByText(TOKEN).props.fsClass).toBeUndefined();
        expect(screen.getByText(TOKEN).props.accessibilityLabel).toBe(TOKEN);
    });
});
