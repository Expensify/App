/** How many upcoming hotel stays a change would affect, from a read the App tags with its own check */
type UpcomingHotelStays = {
    /** Upcoming hotel stays on the Expensify Travel Cards the change would deactivate */
    upcomingHotelStayCount?: number;

    /** ID of the check that wrote this answer, so a page only acts on its own */
    checkID?: string;

    /** Whether the check is still waiting for the count */
    isLoading?: boolean;
};

export default UpcomingHotelStays;
