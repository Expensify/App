/** What happened to one Home suggestion, so dismissals and the 30-day rules sync between devices */
type HomeSuggestionState = {
    /** When the suggestion was last shown to start a 30-day period, as an ISO string */
    shownAt?: string;

    /** When the user last dismissed the suggestion, as an ISO string */
    dismissedAt?: string;

    /** How many 30-day periods the suggestion has been shown for */
    timesShown?: number;
};

/** The state of each Home suggestion, by its key */
type HomeSuggestions = Record<string, HomeSuggestionState>;

export type {HomeSuggestionState};
export default HomeSuggestions;
