type UseEmitComposerScrollEventsOptions = {
    enabled?: boolean;
};

type UseEmitComposerScrollEvents = (options?: UseEmitComposerScrollEventsOptions) => () => void;

export default UseEmitComposerScrollEvents;
