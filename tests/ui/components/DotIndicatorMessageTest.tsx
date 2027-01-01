import {render, screen} from '@testing-library/react-native';

import DotIndicatorMessage from '@components/DotIndicatorMessage';
import type Text from '@components/Text';

import type * as DeviceCapabilities from '@libs/DeviceCapabilities';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import getPlatform from '@libs/getPlatform';

import CONST from '@src/CONST';

import React from 'react';

let mockShouldUseNarrowLayout = false;

jest.mock('@components/Icon', () => jest.fn(() => null));
jest.mock('@components/RenderHTML', () => {
    const {default: MockText} = jest.requireActual<{default: typeof Text}>('@components/Text');
    return ({html}: {html: string}) => <MockText testID="mock-render-html">{html}</MockText>;
});
jest.mock('@components/Button', () => {
    const {default: MockText} = jest.requireActual<{default: typeof Text}>('@components/Text');
    function MockButton({children}: {children?: React.ReactNode}) {
        return children;
    }
    MockButton.Icon = () => null;
    MockButton.Text = ({children}: {children?: React.ReactNode}) => <MockText>{children}</MockText>;
    return MockButton;
});
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: jest.fn(() => ({ArrowCircleClockwise: () => null, DotIndicator: () => null, Download: () => null})),
}));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@hooks/useResponsiveLayout', () =>
    jest.fn(() => ({
        shouldUseNarrowLayout: mockShouldUseNarrowLayout,
        isSmallScreenWidth: false,
        isInNarrowPaneModal: false,
    })),
);
jest.mock('@hooks/useStyleUtils', () => jest.fn(() => ({getDotIndicatorTextStyles: jest.fn(() => ({}))})));
jest.mock('@hooks/useTheme', () => jest.fn(() => ({danger: '', success: '', text: ''})));
jest.mock('@hooks/useThemeStyles', () =>
    jest.fn(() => ({
        userSelectText: {userSelect: 'text'},
        userSelectNone: {userSelect: 'none'},
        dotIndicatorMessage: {},
        offlineFeedbackErrorDot: {},
        offlineFeedbackTextContainer: {},
    })),
);
jest.mock('@libs/DeviceCapabilities', () => ({
    ...jest.requireActual<typeof DeviceCapabilities>('@libs/DeviceCapabilities'),
    canUseTouchScreen: jest.fn(),
}));
jest.mock('@libs/getPlatform', () => jest.fn());

const mockedCanUseTouchScreen = jest.mocked(canUseTouchScreen);
const mockedGetPlatform = jest.mocked(getPlatform);
const MESSAGE = 'Company card required';

function renderMessage() {
    return render(
        <DotIndicatorMessage
            messages={{error: MESSAGE}}
            type="error"
            isSelectable={false}
        />,
    );
}

describe('DotIndicatorMessage selection override', () => {
    beforeEach(() => {
        mockShouldUseNarrowLayout = false;
        mockedCanUseTouchScreen.mockReturnValue(false);
    });

    it('disables text selection on web when explicitly requested', () => {
        // Given a web layout whose default behavior allows text selection.
        mockedGetPlatform.mockReturnValue(CONST.PLATFORM.WEB);

        // When the caller explicitly disables selection.
        renderMessage();

        // Then the web-specific override prevents text selection.
        expect(screen.getByText(MESSAGE)).toHaveStyle({userSelect: 'none'});
    });

    it('preserves the default text selection behavior on native', () => {
        // Given a native layout whose default behavior allows text selection.
        mockedGetPlatform.mockReturnValue(CONST.PLATFORM.IOS);

        // When the caller passes the web-specific selection override.
        renderMessage();

        // Then native ignores the override and keeps its existing selection behavior.
        expect(screen.getByText(MESSAGE)).toHaveStyle({userSelect: 'text'});
    });
});

describe('DotIndicatorMessage duplicate errors', () => {
    it('shows identical field errors once without hiding distinct errors', () => {
        // Given failed card name and start date edits with the same message but different timestamps.
        const genericError = 'Something went wrong. Please try again.';
        const distinctError = 'Unassignment failed';
        const startDateErrorKey = '1700000000000000';
        const cardTitleErrorKey = '1700000000000001';
        const rootErrorKey = '1700000000000002';

        // When the row feedback renders both failures alongside an unrelated failure.
        render(
            <DotIndicatorMessage
                messages={{
                    [startDateErrorKey]: genericError,
                    [cardTitleErrorKey]: genericError,
                    [rootErrorKey]: distinctError,
                }}
                type="error"
            />,
        );

        // Then repeated generic errors occupy one line while distinct feedback remains visible.
        expect(screen.getAllByText(genericError)).toHaveLength(1);
        expect(screen.getByText(distinctError)).toBeOnTheScreen();
    });
});

describe('DotIndicatorMessage receipt error server reason', () => {
    it('renders the server rejection message while keeping receipt retry and save actions', () => {
        // Given a receipt error carrying a server rejection reason and a retry callback.
        const serverReason = 'New expenses cannot be added to this report.';

        // When rendering DotIndicatorMessage with that receipt error.
        render(
            <DotIndicatorMessage
                messages={{
                    receiptError: {
                        error: CONST.IOU.RECEIPT_ERROR,
                        source: 'file:///receipt.jpg',
                        filename: 'receipt.jpg',
                        action: CONST.IOU.ACTION_PARAMS.MONEY_REQUEST,
                        message: serverReason,
                    },
                }}
                type="error"
                onRetryReceiptUpload={jest.fn()}
            />,
        );

        // Then the server rejection message is shown along with both Try again and Save buttons.
        expect(screen.getByText(serverReason)).toBeOnTheScreen();
        expect(screen.getByText('common.tryAgain')).toBeOnTheScreen();
        expect(screen.getByText('common.save')).toBeOnTheScreen();
    });

    it('keeps generic receipt upload guidance when an unrelated string error is present without ReceiptError.message', () => {
        // Given a receipt error without a server rejection message alongside an unrelated edit error string.
        const messagesWithUnrelatedString = {
            receiptError: {
                error: CONST.IOU.RECEIPT_ERROR,
                source: 'file:///receipt.jpg',
                filename: 'receipt.jpg',
                action: CONST.IOU.ACTION_PARAMS.MONEY_REQUEST,
            },
            editError: 'Unable to find that request',
        };

        // When rendering DotIndicatorMessage with both errors.
        render(
            <DotIndicatorMessage
                messages={messagesWithUnrelatedString}
                type="error"
                onRetryReceiptUpload={jest.fn()}
            />,
        );

        // Then the localized receipt upload failure copy stays above Try again and Save.
        expect(screen.getByText('iou.error.receiptUploadFailedMessage')).toBeOnTheScreen();
        expect(screen.queryByText('Unable to find that request')).not.toBeOnTheScreen();
    });

    it('renders HTML server rejection messages through RenderHTML alongside receipt buttons', () => {
        // Given a receipt error carrying an HTML server rejection message.
        const htmlServerReason = 'Check <a href="https://expensify.com">policy settings</a>.';
        const messages = {
            receiptError: {
                error: CONST.IOU.RECEIPT_ERROR,
                source: 'file:///receipt.jpg',
                filename: 'receipt.jpg',
                action: CONST.IOU.ACTION_PARAMS.MONEY_REQUEST,
                message: htmlServerReason,
            },
        };

        // When rendering DotIndicatorMessage with that HTML rejection message.
        render(
            <DotIndicatorMessage
                messages={messages}
                type="error"
                onRetryReceiptUpload={jest.fn()}
            />,
        );

        // Then RenderHTML renders the markup inside an rbr tag while keeping Try again and Save buttons.
        expect(screen.getByTestId('mock-render-html')).toHaveTextContent(`<rbr>${htmlServerReason}</rbr>`);
        expect(screen.getByText('common.tryAgain')).toBeOnTheScreen();
        expect(screen.getByText('common.save')).toBeOnTheScreen();
    });
});
