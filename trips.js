const trips = JSON.parse(
    localStorage.getItem("whimsy-trips")
) ?? [
    {
        trip_id: crypto.randomUUID(),
        name: "Japan Trip",
        timezone: "Asia/Tokyo",
        timezoneLabel: "JST",
        start_date: "",
        end_date: ""
    }
];

let currentTrip =
    trips.find(trip =>
        trip.trip_id === localStorage.getItem("whimsy-current-trip")
    ) || trips[0];

function saveTrips() {
    localStorage.setItem(
        "whimsy-trips",
        JSON.stringify(trips)
    );

    localStorage.setItem(
        "whimsy-current-trip",
        currentTrip.trip_id
    );
}

saveTrips();