/** Keeps carousel navigation available until focused password entry starts, without resetting form state on resize. */
import {fireEvent, render, screen} from '@testing-library/react-native';

import PDFPasswordForm from '@components/PDFView/PDFPasswordForm';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import React from 'react';

import createMock from '../utils/createMock';

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useResponsiveLayout', () => jest.fn(() => ({shouldUseNarrowLayout: true})));

describe('PDF password entry lifecycle', () => {
    beforeEach(() => {
        jest.mocked(useResponsiveLayout).mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout: true}));
    });

    it('does not register the locked information message or an unfocused entry, then releases on slide blur and unlock', () => {
        // Given a locked PDF showing only the information message
        const release = jest.fn();
        const register = jest.fn(() => release);
        const {rerender, unmount} = render(
            <PDFPasswordForm
                isFocused={false}
                onPasswordEntry={register}
            />,
        );
        expect(register).not.toHaveBeenCalled();

        // When entry opens offscreen, it must wait for the slide to become focused
        fireEvent.press(screen.getByText('attachmentView.pdfPasswordForm.linkText', {exact: false}), {preventDefault: jest.fn()});
        expect(register).not.toHaveBeenCalled();
        rerender(
            <PDFPasswordForm
                isFocused
                onPasswordEntry={register}
            />,
        );

        // Then only the focused entry registers; slide blur releases it, refocus reacquires it, and unlock unmount releases it
        expect(register).toHaveBeenCalledTimes(1);
        rerender(
            <PDFPasswordForm
                isFocused={false}
                onPasswordEntry={register}
            />,
        );
        expect(release).toHaveBeenCalledTimes(1);
        rerender(
            <PDFPasswordForm
                isFocused
                onPasswordEntry={register}
            />,
        );
        expect(register).toHaveBeenCalledTimes(2);
        unmount();
        expect(release).toHaveBeenCalledTimes(2);
    });

    it('preserves entered password, validation and input identity across layout changes and input blur', () => {
        // Given a focused entry with a typed password and a server validation error
        const release = jest.fn();
        const register = jest.fn(() => release);
        const submit = jest.fn();
        const {rerender} = render(
            <PDFPasswordForm
                isFocused
                onPasswordEntry={register}
                onSubmit={submit}
            />,
        );
        fireEvent.press(screen.getByText('attachmentView.pdfPasswordForm.linkText', {exact: false}), {preventDefault: jest.fn()});
        const input = screen.getByLabelText('common.password');
        fireEvent.changeText(input, 'retained-password');
        rerender(
            <PDFPasswordForm
                isFocused
                isPasswordInvalid
                onPasswordEntry={register}
                onSubmit={submit}
            />,
        );
        expect(screen.getByText('attachmentView.passwordIncorrect')).toBeOnTheScreen();

        // When responsive layout changes during rotation and input focus moves within the entry interaction
        jest.mocked(useResponsiveLayout).mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout: false}));
        rerender(
            <PDFPasswordForm
                isFocused
                isPasswordInvalid
                onPasswordEntry={register}
                onSubmit={submit}
            />,
        );
        fireEvent(input, 'blur');

        // Then form state and the input instance survive without releasing suppression or resubmitting
        expect(screen.getByLabelText('common.password')).toBe(input);
        expect(screen.getByText('attachmentView.passwordIncorrect')).toBeOnTheScreen();
        expect(register).toHaveBeenCalledTimes(1);
        expect(release).not.toHaveBeenCalled();
        expect(submit).not.toHaveBeenCalled();
        rerender(
            <PDFPasswordForm
                isFocused
                onPasswordEntry={register}
                onSubmit={submit}
            />,
        );
        fireEvent.press(screen.getByText('common.confirm'));
        expect(submit).toHaveBeenCalledWith('retained-password');
    });

    it('keeps one registration when the parent re-renders with a new callback', () => {
        // Given a focused entry registered through the first callback
        const release = jest.fn();
        const firstRegister = jest.fn(() => release);
        const {rerender, unmount} = render(
            <PDFPasswordForm
                isFocused
                onPasswordEntry={firstRegister}
            />,
        );
        fireEvent.press(screen.getByText('attachmentView.pdfPasswordForm.linkText', {exact: false}), {preventDefault: jest.fn()});
        expect(firstRegister).toHaveBeenCalledTimes(1);

        // When the carousel re-renders and passes a new function
        const secondRegister = jest.fn(() => release);
        rerender(
            <PDFPasswordForm
                isFocused
                onPasswordEntry={secondRegister}
            />,
        );

        // Then the entry is neither released nor registered again, so the carousel state doesn't churn
        expect(release).not.toHaveBeenCalled();
        expect(secondRegister).not.toHaveBeenCalled();
        unmount();
        expect(release).toHaveBeenCalledTimes(1);
    });
});
