import {render, screen} from '@testing-library/react-native';

import useNonPersonalCardList from '@hooks/useNonPersonalCardList';

import {getMicroSecondOnyxErrorWithMessage} from '@libs/ErrorUtils';

import ReportVirtualCardFraudVerifyAccountPage from '@pages/settings/Wallet/ReportVirtualCardFraudVerifyAccountPage';

import React from 'react';

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => key,
    })),
);

jest.mock('@hooks/useOnyx', () => jest.fn(() => [undefined]));

jest.mock('@hooks/useInitialOnyxValue', () => jest.fn(() => undefined));

jest.mock('@hooks/useNonPersonalCardList', () => jest.fn());

jest.mock('@hooks/usePrimaryContactMethod', () => jest.fn(() => 'cardholder@example.com'));

jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => ''));

jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
}));

jest.mock('@libs/actions/Card', () => ({
    clearCardListErrors: jest.fn(),
    reportVirtualExpensifyCardFraud: jest.fn(),
}));

jest.mock('@libs/actions/User', () => ({
    requestValidateCodeAction: jest.fn(),
    clearValidateCodeActionError: jest.fn(),
}));

jest.mock('@components/ValidateCodeActionModal/ValidateCodeActionContent', () => {
    const {Text} = jest.requireActual<Record<string, React.ComponentType<{children?: React.ReactNode}>>>('react-native');
    function MockValidateCodeActionContent({validateError}: {validateError?: Record<string, string>}) {
        return <Text>{Object.values(validateError ?? {}).join(' ')}</Text>;
    }
    return MockValidateCodeActionContent;
});

const CARD_ID = '111';

describe('ReportVirtualCardFraudVerifyAccountPage', () => {
    it('shows the error the server sets on the card', () => {
        // Given the server rejected the report and set its error on the card
        jest.mocked(useNonPersonalCardList).mockReturnValue({
            // @ts-expect-error -- Only the fields the page reads are needed.
            [CARD_ID]: {cardID: Number(CARD_ID), errors: getMicroSecondOnyxErrorWithMessage('Please ask your workspace admin for a new card.')},
        });

        // When the page renders
        render(
            <ReportVirtualCardFraudVerifyAccountPage
                // @ts-expect-error -- Only the route params are read by the page.
                route={{params: {cardID: CARD_ID}}}
            />,
        );

        // Then the error is passed to the code form, which shows it under the code
        expect(screen.getByText('Please ask your workspace admin for a new card.')).toBeTruthy();
    });
});
