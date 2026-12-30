import isHTMLElement from '@libs/isHTMLElement';

import type {ComponentRef} from 'react';
import type {View} from 'react-native';

import React, {createContext, useContext, useLayoutEffect, useRef, useState, useSyncExternalStore} from 'react';

type LabelEntry = {id: number; text: string};

type DialogLabelData = {
    containerRef: React.RefObject<ComponentRef<typeof View> | HTMLElement | null>;
    isInsideDialog: boolean;
    /**
     * Accessible name for the dialog — applied as a React `aria-label` prop (not via DOM setAttribute).
     * JAWS's virtual buffer misses post-render setAttribute; declarative props are written at commit time.
     */
    dialogAriaLabel: string | undefined;

    /** The id a modal's title takes. The modal is named by it from its first render, so it needs no `dialogAriaLabel`. */
    titleID: string | undefined;
};

type DialogLabelActions = {
    pushLabel: (text: string) => number;
    popLabel: (id: number) => void;
    claimInitialFocus: () => boolean;
};

const DialogLabelDataContext = createContext<DialogLabelData>({
    containerRef: {current: null},
    isInsideDialog: false,
    dialogAriaLabel: undefined,
    titleID: undefined,
});

const DialogLabelActionsContext = createContext<DialogLabelActions>({
    pushLabel: () => 0,
    popLabel: () => {},
    claimInitialFocus: () => false,
});

type DialogLabelProviderProps = {
    children: React.ReactNode;
    /** Pass via `useState`/callback-ref so the provider observes node identity changes; a `RefObject` would pin the MutationObserver to the original node across Animated.View remounts. */
    containerNode: ComponentRef<typeof View> | HTMLElement | null;
    /**
     * When provided, used instead of observing the container's role/aria-modal attributes.
     * Prefer this in production so dialog semantics stay in React props (resize updates `isSmallScreenWidth`).
     */
    hasDialogSemantics?: boolean;
};

// Title-stack and initial-focus claim are co-located: each pushLabel re-arms the focus claim so a sub-screen re-receives initial focus.
function DialogLabelProvider({children, containerNode, hasDialogSemantics: hasDialogSemanticsProp}: DialogLabelProviderProps) {
    const nextIdRef = useRef(0);
    const labelStackRef = useRef<LabelEntry[]>([]);
    const initialFocusClaimedRef = useRef(false);
    const containerRef = useRef<ComponentRef<typeof View> | HTMLElement | null>(null);
    const [activeLabel, setActiveLabel] = useState<string | undefined>();

    useLayoutEffect(() => {
        containerRef.current = containerNode ?? null;
    }, [containerNode]);

    const hasDialogSemanticsFromDom = useSyncExternalStore(
        (callback) => {
            // Only observe the DOM when the caller did not pass an explicit prop.
            if (hasDialogSemanticsProp !== undefined || typeof MutationObserver === 'undefined' || !isHTMLElement(containerNode)) {
                return () => {};
            }
            const observer = new MutationObserver(callback);
            observer.observe(containerNode, {attributes: true, attributeFilter: ['role', 'aria-modal']});
            return () => observer.disconnect();
        },
        () => {
            if (hasDialogSemanticsProp !== undefined || !isHTMLElement(containerNode)) {
                return false;
            }
            return containerNode.getAttribute('role') === 'dialog' || containerNode.getAttribute('aria-modal') === 'true';
        },
        () => false,
    );

    const hasDialogSemantics = hasDialogSemanticsProp ?? hasDialogSemanticsFromDom;

    const syncActiveLabelFromStack = () => {
        const top = labelStackRef.current.at(-1);
        setActiveLabel((prev) => {
            const next = top?.text;
            return prev === next ? prev : next;
        });
    };

    const pushLabel = (text: string): number => {
        const id = nextIdRef.current++;
        labelStackRef.current = [...labelStackRef.current, {id, text}];
        initialFocusClaimedRef.current = false;
        syncActiveLabelFromStack();
        return id;
    };

    const popLabel = (id: number) => {
        labelStackRef.current = labelStackRef.current.filter((entry) => entry.id !== id);
        syncActiveLabelFromStack();
    };

    const claimInitialFocus = (): boolean => {
        if (initialFocusClaimedRef.current) {
            return false;
        }
        initialFocusClaimedRef.current = true;
        return true;
    };

    const data: DialogLabelData = {
        containerRef,
        isInsideDialog: hasDialogSemantics,
        // Only expose a name when the container is a dialog (wide RHP).
        dialogAriaLabel: hasDialogSemantics ? activeLabel : undefined,
        titleID: undefined,
    };

    const actions: DialogLabelActions = {
        pushLabel,
        popLabel,
        claimInitialFocus,
    };

    return (
        <DialogLabelDataContext.Provider value={data}>
            <DialogLabelActionsContext.Provider value={actions}>{children}</DialogLabelActionsContext.Provider>
        </DialogLabelDataContext.Provider>
    );
}

type ModalLabelProviderProps = {
    children: React.ReactNode;

    /** Host node of the modal's content */
    containerRef: DialogLabelData['containerRef'];

    titleID: string;
};

/** Makes a modal the nearest dialog for the header inside it, so the header names, announces and focuses the modal and never the side pane behind it. */
function ModalLabelProvider({children, containerRef, titleID}: ModalLabelProviderProps) {
    // A modal over a central page keeps the focus handling of that page, as it does on narrow layouts.
    const {isInsideDialog} = useDialogLabelData();
    const hasUnclaimedLabelRef = useRef(false);

    const data: DialogLabelData = {containerRef, isInsideDialog, dialogAriaLabel: undefined, titleID};

    const actions: DialogLabelActions = {
        pushLabel: () => {
            hasUnclaimedLabelRef.current = true;
            return 0;
        },
        popLabel: () => {},
        // A confirmation has a title but no label. Focus must not move to its first button, because Enter would press that one instead of confirming.
        claimInitialFocus: () => {
            const canClaim = hasUnclaimedLabelRef.current;
            hasUnclaimedLabelRef.current = false;
            return canClaim;
        },
    };

    return (
        <DialogLabelDataContext.Provider value={data}>
            <DialogLabelActionsContext.Provider value={actions}>{children}</DialogLabelActionsContext.Provider>
        </DialogLabelDataContext.Provider>
    );
}

function useDialogLabelData(): DialogLabelData {
    return useContext(DialogLabelDataContext);
}

function useDialogLabelActions(): DialogLabelActions {
    return useContext(DialogLabelActionsContext);
}

export {DialogLabelProvider, ModalLabelProvider, useDialogLabelData, useDialogLabelActions};
