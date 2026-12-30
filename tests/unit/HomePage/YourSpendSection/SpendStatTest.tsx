/* eslint-disable rulesdir/no-raw-typography -- The assertions read the rendered font size, they do not style anything. */
import {render, screen} from '@testing-library/react-native';

import SpendStat from '@pages/home/YourSpendSection/SpendStat';

import variables from '@styles/variables';

import React from 'react';

describe('SpendStat.Amount', () => {
    it('keeps the heading size for an amount of usual length', () => {
        // Given an amount that fits a stat column at the heading size
        render(<SpendStat.Amount text="$1,234.56" />);

        // Then it renders at the heading size, like every other amount
        expect(screen.getByText('$1,234.56')).toHaveStyle({fontSize: variables.fontSizeH2});
    });

    it('steps a long amount down one font size so more of it fits', () => {
        // Given an amount in the millions, which would be cut off in a narrow column at the heading size
        render(<SpendStat.Amount text="$9,999,999.99" />);

        // Then it renders one size smaller, as design asked for very long amounts
        expect(screen.getByText('$9,999,999.99')).toHaveStyle({fontSize: variables.fontSizeLarge});
    });
});
