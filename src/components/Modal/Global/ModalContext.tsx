import Log from '@libs/Log';

import CONST from '@src/CONST';

import noop from 'lodash/noop';
import React, {useContext, useEffect, useRef, useState} from 'react';

import useDismissModalsOnSessionChange from './useDismissModalsOnSessionChange';

const ModalActions = {
    CONFIRM: 'CONFIRM',
    CLOSE: 'CLOSE',
    DISMISS: 'DISMISS',
} as const;

type ModalAction = (typeof ModalActions)[keyof typeof ModalActions];

type ModalStateChangePayload<A extends ModalAction = ModalAction> = {action: A};

type ModalProps = {
    closeModal: (param?: ModalStateChangePayload) => void;
    resolveModal: (param?: ModalStateChangePayload) => void;
};

type ModalContextType = {
    /** Pending interactions are abandoned on session changes unless their caller explicitly opts into settlement. */
    showModal<P extends ModalProps>(options: {
        component: React.FunctionComponent<P>;
        props?: Omit<P, 'closeModal' | 'resolveModal'>;
        id?: string;
        isCloseable?: boolean;
        /** If true, this modal's promise resolves with DISMISS on sign-out or account switch. If false, the promise neither resolves nor rejects in that case. */
        settleOnSessionChange?: boolean;
    }): Promise<ModalStateChangePayload>;
    closeModal(data?: ModalStateChangePayload): void;
    closeModalByID(id: string, data?: ModalStateChangePayload): void;
    resolveModal(data?: ModalStateChangePayload): void;
};

const ModalContext = React.createContext<ModalContextType>({
    showModal: () => Promise.resolve({action: 'CLOSE'}),
    closeModal: noop,
    closeModalByID: noop,
    resolveModal: noop,
});

const useModal = () => useContext(ModalContext);

type ModalInfo = {
    id: string;
    component: React.FunctionComponent<ModalProps>;
    props?: Record<string, unknown>;
    isCloseable: boolean;
};

type CloseModalPromiseWithResolvers = ReturnType<typeof Promise.withResolvers<ModalStateChangePayload>> & {settleOnSessionChange: boolean};

function ModalProvider({children}: {children: React.ReactNode}) {
    const [modalStack, setModalStack] = useState<{modals: ModalInfo[]}>({modals: []});
    const modalIDRef = useRef(1);
    const modalPromisesStack = useRef<Record<string, CloseModalPromiseWithResolvers>>({});

    // We use a ref because `resolveModal` is called on demand, so it doesn't need to re-render whenever `modalStack` changes.
    // This keeps the `ModalContext.Provider` value stable and prevents unnecessary updates, avoiding an infinite re-render loop (#96411).
    const modalStackRef = useRef(modalStack);
    useEffect(() => {
        modalStackRef.current = modalStack;
    }, [modalStack]);

    const dismissModals = () => {
        const pendingInteractions = Object.values(modalPromisesStack.current);
        modalPromisesStack.current = {};
        modalStackRef.current = {modals: []};
        setModalStack({modals: []});

        // Most callers cannot safely resume in another account. Audited callers can opt in to release their resources.
        for (const interaction of pendingInteractions) {
            if (interaction.settleOnSessionChange) {
                interaction.resolve({action: ModalActions.DISMISS});
            }
        }
    };

    useDismissModalsOnSessionChange(dismissModals);

    const showModal: ModalContextType['showModal'] = ({component, props, id, isCloseable = true, settleOnSessionChange = false}) => {
        // This is a promise that will resolve when the modal is closed
        let closeModalPromise: CloseModalPromiseWithResolvers | null = id ? modalPromisesStack.current?.[id] : null;

        const modalID = id ?? String(modalIDRef.current++);
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- one stack holds modals with different props, kept beside each component as a plain record; TypeScript cannot prove those props plus the two callbacks make up the component's own props
        const modalComponent = component as React.FunctionComponent<ModalProps>;

        if (!closeModalPromise) {
            // Create a new promise with resolvers to be resolved when the modal is closed
            const promiseWithResolvers = Promise.withResolvers<ModalStateChangePayload>();
            closeModalPromise = {...promiseWithResolvers, settleOnSessionChange};

            // New modal => update modals stack
            setModalStack((prevState) => ({
                ...prevState,
                modals: [...prevState.modals, {component: modalComponent, props, isCloseable, id: modalID}],
            }));
            modalPromisesStack.current[modalID] = closeModalPromise;
        } else {
            // If it is an existing modal, update props in place instead of stacking a new modal
            setModalStack((prevState) => {
                const modals = prevState.modals.map((modal) => {
                    if (modal.id === id) {
                        return {component: modalComponent, props, isCloseable, id: modalID};
                    }
                    return modal;
                });
                return {...prevState, modals};
            });
        }

        return closeModalPromise.promise;
    };

    // Resolves the modal promise without closing the modal
    // Used for async confirmation flows where the modal stays open with loading state
    const resolveModal: ModalContextType['resolveModal'] = (data = {action: ModalActions.CONFIRM}) => {
        const lastModalId = modalStackRef.current.modals.at(-1)?.id;

        if (!lastModalId) {
            return;
        }

        const lastModalPromise = modalPromisesStack.current?.[lastModalId];
        if (lastModalPromise) {
            lastModalPromise.resolve(data);
            delete modalPromisesStack.current[lastModalId];
        }
    };

    const closeModal: ModalContextType['closeModal'] = (data = {action: ModalActions.CLOSE}) => {
        setModalStack((prevState) => {
            const lastModalId = prevState.modals.at(-1)?.id;

            if (!lastModalId) {
                Log.alert(`${CONST.ERROR.ENSURE_BUG_BOT} Empty modals stack while attempting to close one. This should never happen.`);
            } else {
                const lastModalPromise = modalPromisesStack.current?.[lastModalId];
                if (!lastModalPromise) {
                    // Promise may have already been resolved by resolveModal, which is fine
                } else {
                    lastModalPromise.resolve(data);
                    delete modalPromisesStack.current[lastModalId];
                }
            }

            return {
                ...prevState,
                modals: prevState.modals.slice(0, -1),
            };
        });
    };

    // Closes one named entry wherever it sits in the stack, which a caller needs when the thing its modal was asking
    // about has gone away and the user never answered. Such a caller cannot use `closeModal`, because by then another
    // modal may sit above it and that is the one `closeModal` would take down.
    const closeModalByID: ModalContextType['closeModalByID'] = (id, data = {action: ModalActions.CLOSE}) => {
        setModalStack((prevState) => {
            if (!prevState.modals.some((modal) => modal.id === id)) {
                return prevState;
            }

            const modalPromise = modalPromisesStack.current?.[id];
            if (modalPromise) {
                modalPromise.resolve(data);
                delete modalPromisesStack.current[id];
            }

            return {
                ...prevState,
                modals: prevState.modals.filter((modal) => modal.id !== id),
            };
        });
    };

    const modalToRender = modalStack.modals.length > 0 ? modalStack.modals.at(modalStack.modals.length - 1) : null;
    const ModalComponent = modalToRender?.component;

    return (
        <ModalContext.Provider value={{showModal, closeModal, closeModalByID, resolveModal}}>
            {children}
            {!!ModalComponent && (
                <ModalComponent
                    {...modalToRender.props}
                    key={modalToRender.id}
                    closeModal={closeModal}
                    resolveModal={resolveModal}
                />
            )}
        </ModalContext.Provider>
    );
}

export type {ModalProps, ModalStateChangePayload};
export {ModalProvider, useModal, ModalActions};
