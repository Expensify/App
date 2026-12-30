/** Keeps one pending seek per player, so every view showing a shared player reads and clears the same seek. */
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import type {VideoPlayer} from 'expo-video';

import React, {useContext, useState} from 'react';

type SeekTargetPositionUpdate = number | null | ((target: number | null) => number | null);

type VideoSeekTargetActionsContext = {
    /** Sets, replaces or clears the pending seek of the given player. */
    updateSeekTargetPosition: (player: VideoPlayer, update: SeekTargetPositionUpdate) => void;
};

const ContextState = React.createContext<ReadonlyMap<VideoPlayer, number> | null>(null);
const ContextActions = React.createContext<VideoSeekTargetActionsContext | null>(null);

function VideoSeekTargetContextProvider({children}: ChildrenProps) {
    const [seekTargetPositions, setSeekTargetPositions] = useState<ReadonlyMap<VideoPlayer, number>>(() => new Map());

    const updateSeekTargetPosition: VideoSeekTargetActionsContext['updateSeekTargetPosition'] = (player, update) => {
        setSeekTargetPositions((positions) => {
            const target = positions.get(player) ?? null;
            const nextTarget = typeof update === 'function' ? update(target) : update;
            // A timeUpdate fires on every frame and calls this updater, so return the same Map when the target is unchanged to avoid re-rendering every player.
            if (nextTarget === target) {
                return positions;
            }
            const nextPositions = new Map(positions);
            if (nextTarget === null) {
                nextPositions.delete(player);
            } else {
                nextPositions.set(player, nextTarget);
            }
            return nextPositions;
        });
    };

    // Because of the React Compiler we don't need to memoize it manually
    // eslint-disable-next-line react/jsx-no-constructed-context-values
    const actionsValue: VideoSeekTargetActionsContext = {updateSeekTargetPosition};

    return (
        <ContextState.Provider value={seekTargetPositions}>
            <ContextActions.Provider value={actionsValue}>{children}</ContextActions.Provider>
        </ContextState.Provider>
    );
}

function useVideoSeekTargetState() {
    const seekTargetPositions = useContext(ContextState);
    if (!seekTargetPositions) {
        throw new Error('useVideoSeekTargetState must be used within a VideoSeekTargetContextProvider');
    }
    return seekTargetPositions;
}

function useVideoSeekTargetActions() {
    const actions = useContext(ContextActions);
    if (!actions) {
        throw new Error('useVideoSeekTargetActions must be used within a VideoSeekTargetContextProvider');
    }
    return actions;
}

export {VideoSeekTargetContextProvider, useVideoSeekTargetState, useVideoSeekTargetActions};
