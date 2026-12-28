const sampleSpots = [
    {
        row_id: "sample-1",
        name: "Stationery Shop",
        area: "Ginza",
        hours: "10:00–17:00",
        status: "Closes in 30 min",
        closingSoon: true,
        tags: ["Shopping"],
        cash: "Y",
        card: "Y",
        tap_to_pay: "U",
        favorite: true,
        visited: false,
        notes: "Look for fountain pens!"
    },
    {
        row_id: "sample-2",
        name: "Little Udon Shop",
        area: "Shinjuku",
        hours: "11:00–21:00",
        status: "Open until 21:00",
        closingSoon: false,
        tags: ["Food"],
        cash: "Y",
        card: "N",
        tap_to_pay: "N",
        favorite: true,
        visited: false,
        notes: "Try the curry udon."
    }
];

let spots = JSON.parse(
    localStorage.getItem("whimsy-spots")
) ?? sampleSpots;

function saveSpots() {
    localStorage.setItem(
        "whimsy-spots",
        JSON.stringify(spots)
    );
}

const paymentIcons = {
    Y: "✅",
    N: "❌",
    U: "❔"
};

function escapeHTML(value) {
    const element = document.createElement("div");
    element.textContent = value;
    return element.innerHTML;
}

function renderSpots() {
    const list = document.getElementById("spot-list");

    list.innerHTML = spots.map(spot => `
        <article class="spot-card
            ${spot.closingSoon ? "closing-soon" : ""}">

            <div class="spot-header">
                <span class="status">
                    ${escapeHTML(spot.status)}
                </span>
                <button class="favorite"
                        data-action="favorite"
                        data-id="${encodeURIComponent(spot.row_id)}">
                    ${spot.favorite ? "★" : "☆"}
                </button>
            </div>

            <h3>${escapeHTML(spot.name)}</h3>

            <p class="location">
                ${escapeHTML(spot.area)} · ${escapeHTML(spot.hours)}
            </p>

            <div class="tags">
                ${spot.tags.map(tag => `
                    <span class="tag">${escapeHTML(tag)}</span>
                `).join("")}
            </div>

            <p class="notes">${escapeHTML(spot.notes)}</p>

            <div class="payments">
                <span>Cash ${paymentIcons[spot.cash]}</span>
                <span>Card ${paymentIcons[spot.card]}</span>
                <span>Tap ${paymentIcons[spot.tap_to_pay]}</span>
            </div>

            <div class="spot-actions">
                <button>↗ Maps</button>
                <button data-action="visited"
                        data-id="${encodeURIComponent(spot.row_id)}"
                        class="${spot.visited ? "visited" : ""}">
                    ${spot.visited ? "✓ Visited" : "Mark visited"}
                </button>
                <button>Edit</button>
            </div>
        </article>
    `).join("");
}

renderSpots();

document.getElementById("spot-list")
    .addEventListener("click", event => {

        const button = event.target.closest(
            "button[data-action]"
        );

        if (!button) return;

        const spot = spots.find(
            s => s.row_id === decodeURIComponent(button.dataset.id)
        );

        if (!spot) return;

        const action = button.dataset.action;

        if (action === "favorite") {
            spot.favorite = !spot.favorite;
        }

        if (action === "visited") {
            spot.visited = !spot.visited;
        }

        saveSpots();
        renderSpots();
    });