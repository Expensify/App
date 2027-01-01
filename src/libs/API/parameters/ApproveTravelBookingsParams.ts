type ApproveTravelBookingsParams = {
    /** The trip room the bookings belong to */
    reportID: string;

    /** JSON array of the bookings to approve. Only these are approved, so a booking added after the approver looked isn't approved too */
    pnrIDs: string;

    /** JSON object of the decision message ID the client adds optimistically for each booking, by pnrID */
    optimisticReportActionIDs: string;
};

export default ApproveTravelBookingsParams;
