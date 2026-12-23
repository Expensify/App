import type TurnstileWidget from '@components/CloudflareChallengeModal/TurnstileWidget';
import {ModalProvider} from '@components/Modal/Global/ModalContext';

import {getRequestCredentials, requestCloudflareChallengeResolution} from '@libs/actions/CloudflareChallenge';
import {READ_COMMANDS} from '@libs/API/types';
import {runSessionCleanupCallbacks} from '@libs/SessionCleanup';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';
import type {Root} from 'react-dom/client';

import React, {act} from 'react';
import {createRoot} from 'react-dom/client';

/* eslint-disable testing-library/no-unnecessary-act -- This test drives a React DOM root directly. */

let mockSetAreModalChildrenMounted: (isMounted: boolean) => void;
let mockDismissModal: (() => void) | undefined;

jest.mock('@components/Modal', () => {
    const {useState} = jest.requireActual<typeof React>('react');
    return function DeferredModal({isVisible, children, onClose}: {isVisible: boolean; children: ReactNode; onClose?: () => void}) {
        const [areChildrenMounted, setAreChildrenMounted] = useState(false);
        mockSetAreModalChildrenMounted = setAreChildrenMounted;
        mockDismissModal = onClose;
        return isVisible && areChildrenMounted ? children : null;
    };
});
jest.mock('@components/HeaderTitle', () => Object.assign(({children}: {children: ReactNode}) => children, {Text: ({children}: {children: ReactNode}) => children}));
jest.mock(
    '@components/Text',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));

// Jest selects the native entry point by default, but this test exercises the browser widget.
jest.mock('@components/CloudflareChallengeModal/TurnstileWidget', () =>
    jest.requireActual<{default: typeof TurnstileWidget}>('@components/CloudflareChallengeModal/TurnstileWidget/index.web.ts'),
);

const useCloudflareChallengeModal = jest.requireActual<{default: () => void}>('@components/CloudflareChallengeModal/useCloudflareChallengeModal/index.web.ts').default;

function ChallengeModalHost() {
    useCloudflareChallengeModal();
    return null;
}

describe('CloudflareChallengeModal on web', () => {
    let root: Root;
    let container: HTMLDivElement;

    beforeEach(() => {
        mockDismissModal = undefined;
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        act(() => {
            root.render(
                <ModalProvider>
                    <ChallengeModalHost />
                </ModalProvider>,
            );
        });
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        delete window.turnstile;
        document.querySelector(`script[src^="${CONST.CLOUDFLARE_CHALLENGE.TURNSTILE.SCRIPT_URL}"]`)?.remove();
        runSessionCleanupCallbacks();
    });

    it('renders again from the cached script when the modal mounts its content after opening', async () => {
        // Given a widget that has loaded once and whose challenge has been dismissed
        const renderWidget = jest.fn<string, [HTMLElement, TurnstileRenderOptions]>().mockReturnValueOnce('first-widget').mockReturnValueOnce('second-widget');
        const removeWidget = jest.fn();
        window.turnstile = {render: renderWidget, remove: removeWidget};
        expect(mockDismissModal).toBeUndefined();
        let firstRequest: Promise<void> | undefined;
        act(() => {
            firstRequest = startChallenge();
        });
        act(() => mockSetAreModalChildrenMounted(true));
        const script = document.querySelector(`script[src^="${CONST.CLOUDFLARE_CHALLENGE.TURNSTILE.SCRIPT_URL}"]`);
        expect(script).not.toBeNull();
        await act(async () => {
            script?.dispatchEvent(new Event('load'));
        });
        expect(renderWidget).toHaveBeenCalledTimes(1);

        const firstRejection = expect(firstRequest).rejects.toMatchObject({message: CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED});
        act(() => mockDismissModal?.());
        await firstRejection;
        expect(removeWidget).toHaveBeenCalledWith('first-widget');

        // When another challenge opens before the modal has mounted its children
        let secondRequest: Promise<void> | undefined;
        await act(async () => {
            secondRequest = startChallenge();
        });
        expect(renderWidget).toHaveBeenCalledTimes(1);
        await act(async () => mockSetAreModalChildrenMounted(true));

        // Then the widget renders once its container exists, and only its own callback settles the request
        expect(renderWidget).toHaveBeenCalledTimes(2);
        expect(container.contains(renderWidget.mock.calls.at(1)?.[0] ?? null)).toBe(true);
        await act(async () => renderWidget.mock.calls.at(0)?.[1].callback('stale-token'));
        expect(getRequestCredentials(READ_COMMANDS.BEGIN_SIGNIN)).toBe('omit');
        act(() => renderWidget.mock.calls.at(1)?.[1].callback('current-token'));
        await expect(secondRequest).resolves.toBeUndefined();
    });

    it('rejects pending requests if the modal host unmounts', async () => {
        // Given a pending request before the widget mounts
        let request: Promise<void> | undefined;
        act(() => {
            request = startChallenge();
        });

        // When the modal host unmounts
        act(() => root.render(null));

        // Then requests waiting for the modal result fail
        await expect(request).rejects.toMatchObject({message: CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED});
    });
});

function startChallenge() {
    const request = requestCloudflareChallengeResolution();
    // Keep test teardown from masking a failed assertion with an unhandled rejection.
    request.catch(() => {});
    return request;
}
