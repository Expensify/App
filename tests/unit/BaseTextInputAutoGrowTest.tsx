import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import BaseTextInput from '@components/TextInput/BaseTextInput';

import {toViewStyle} from '@libs/WebOnlyStyleUtils';

import variables from '@styles/variables';

import React from 'react';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// The native test renderer's animated ref doesn't support the DOM focus listeners used on web.
jest.mock('@components/RNTextInput', () => 'TextInput');

// Jest resolves native modules by default. Exercise the web textarea and its web overflow style.
jest.mock('@components/TextInput/BaseTextInput/implementation', () =>
    jest.requireActual<Record<string, unknown>>('../../src/components/TextInput/BaseTextInput/implementation/index.web.tsx'),
);
jest.mock('@styles/utils/overflowAuto', () => jest.requireActual<Record<string, unknown>>('../../src/styles/utils/overflowAuto/index.ts'));

it('constrains the web textarea to the field only while its content fits', async () => {
    // Given a short report title whose textarea would otherwise extend past the visible field
    const title = 'Expense report';
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <BaseTextInput
                testID="title"
                label="Title"
                value={title}
                autoGrowSingleLine
            />
        </ComposeProviders>,
    );
    await act(waitForBatchedUpdates);
    const input = screen.getByTestId('title');
    const measurement = screen.getByText(title, {includeHiddenElements: true});
    const measure = (height: number) => fireEvent(measurement, 'layout', {nativeEvent: {layout: {height, width: 360}}});

    // When the hidden text fits on one line, focus must not scroll the label out of view.
    measure(variables.inputHeight);
    expect(input).toHaveStyle({maxHeight: '100%', overflow: 'hidden'});

    // When the content exceeds the growth limit, the textarea needs to scroll internally.
    measure(variables.textInputAutoGrowMaxHeight + 1);
    expect(input).not.toHaveStyle({maxHeight: '100%'});
    expect(input).toHaveStyle(toViewStyle({overflow: 'auto'}));

    // Then shortening the title must restore the constraint on the same input.
    measure(variables.inputHeight);
    expect(input).toHaveStyle({maxHeight: '100%', overflow: 'hidden'});
});
