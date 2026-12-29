const sampleSpots = [
    {
        maps_url: "https://maps.apple/p/88kqmznxPSm0~o",
        row_id: "sample-1",
        name: "Cafe&Meal MUJI Tokyo Ariake",
        address: "1-7, Ariake 2-Chōme, Koto, Tokyo, Japan 135-0063",
        hours: {
            mon: [["10:00", "19:00"]],
            tue: [["10:00", "19:00"]],
            wed: [["10:00", "19:00"]],
            thu: [["10:00", "19:00"]],
            fri: [["11:00", "20:00"]],
            sat: [["10:00", "19:00"]],
            sun: [["10:00", "19:00"]]
        },
        tags: ["Food","Cafe"],
        cash: "Y",
        card: "Y",
        tap_to_pay: "Y",
        favorite: true,
        visited: false,
        notes: "Yummy traditional Japanese brekkie!"
    },
    {
        maps_url: "https://maps.apple/p/noWpEbwLbjWcwT",
        row_id: "sample-2",
        name: "Mega Don Quijote Shibuya Main Shop",
        address: "28-6, Udagawacho, Shibuya, Tokyo, Japan 150-0042",
        hours: "24 hours",
        tags: ["Shopping","Open Late"],
        cash: "U",
        card: "Y",
        tap_to_pay: "Y",
        favorite: false,
        visited: false,
        notes: "Mega store for all needs and wants"
    },
    {
        maps_url: "https://maps.apple/p/Bmw5bLJR4qEraT",
        row_id: "sample-3",
        name: "Lawson",
        address: "8-3, Nishishinjuku 3-Chōme, Shinjuku, Tokyo, Japan 160-0023",
        hours: "24 hours",
        tags: ["Konbini","Food","Shopping","Open Late"],
        cash: "U",
        card: "Y",
        tap_to_pay: "Y",
        favorite: true,
        visited: false,
        notes: "Mega store for all needs and wants"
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

const currentTrip = {
    name: "Japan with family",
    timezone: "Asia/Tokyo",
    timezoneLabel: "JST"
};

function getTripTime() {
    return new Intl.DateTimeFormat("en-GB", {
        timeZone: currentTrip.timezone,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    }).format(new Date());
}

function updateClock() {
    document.getElementById("trip-clock").textContent =
        `${getTripTime()} ${currentTrip.timezoneLabel}`;
}

updateClock();
setInterval(updateClock, 1000);

function toMinutes(time) {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
}

function getSpotStatus(spot) {
    const schedule = normalizeHours(spot.hours);

    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: currentTrip.timezone,
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    }).formatToParts(new Date());

    const time = Object.fromEntries(
        parts.map(p => [p.type, p.value])
    );

    const day = WEEK_DAYS.indexOf(time.weekday.toLowerCase());
    const now = Number(time.hour) * 60 + Number(time.minute);
    const todayHours = formatDayHours(schedule[WEEK_DAYS[day]]);

    const intervals = [];

    // Include yesterday's overnight hours and upcoming days.
    for (let offset = -1; offset <= 7; offset++) {
        const key = WEEK_DAYS[(day + offset + 7) % 7];

        for (const [open, close] of schedule[key] || []) {
            const start = toMinutes(open);
            let end = toMinutes(close);

            if (end < start) end += 1440;

            intervals.push([
                start + offset * 1440,
                end + offset * 1440
            ]);
        }
    }

    intervals.sort((a, b) => a[0] - b[0]);

    // Combine continuous opening periods.
    const merged = [];

    for (const range of intervals) {
        const last = merged[merged.length - 1];

        if (last && range[0] <= last[1]) {
            last[1] = Math.max(last[1], range[1]);
        } else {
            merged.push([...range]);
        }
    }

    const active = merged.find(
        ([start, end]) => now >= start && now < end
    );

    const next = merged.find(([start]) => start > now);

    const isOpen = !!active;
    const alwaysOpen = isOpen && active[1] >= 7 * 1440;

    const remaining = isOpen && !alwaysOpen
        ? active[1] - now : null;

    const unknown = schedule[WEEK_DAYS[day]] === null;

    const untilOpen = !isOpen && !unknown && next
        ? next[0] - now : null;

    const closingSoon =
        remaining !== null && remaining <= 60;

    const openingSoon =
        untilOpen !== null && untilOpen <= 60;

    return {
        todayHours,
        isOpen,
        closingSoon,
        openingSoon,
        minutesUntilClose: remaining,
        minutesUntilOpen: untilOpen,

        status: alwaysOpen ? "Open 24 hours"
            : closingSoon ? `Closes in ${remaining} min`
            : isOpen ? "Open now"
            : openingSoon ? `Opens in ${untilOpen} min`
            : unknown ? "Hours unknown"
            : "Closed"
    };
}

function priority(spot) {
    if (spot.visited) return 5;
    if (spot.closingSoon) return 0;
    if (spot.isOpen && spot.favorite) return 1;
    if (spot.isOpen) return 2;
    if (spot.favorite) return 3;
    return 4;
}

const selectedTags = new Set();

function tagColor(tag) {
    const colors = {
        food: "tag-food",
        shopping: "tag-shopping",
        cafe: "tag-cafe",
        sightseeing: "tag-sightseeing",
        konbini: "tag-konbini",
        museum: "tag-museum",
        "open late": "tag-open-late",
        fancy: "tag-fancy"
    };

    return colors[tag.toLowerCase()] || "";
}

const defaultTags = [
    "Food",
    "Shopping",
    "Cafe",
    "Sightseeing",
    "Konbini",
    "Museum",
    "Open late",
    "Fancy"
];

let tagsExpanded = false;

function renderFilters() {
    const areaFilter = document.getElementById("area-filter");
    const previousArea = areaFilter.value;

    const areas = [...new Set(
        spots.map(spot => getSpotArea(spot)).filter(Boolean)
    )].sort();

    areaFilter.replaceChildren(
        new Option("All areas", ""),
        ...areas.map(area => new Option(area, area))
    );

    areaFilter.value = areas.includes(previousArea)
        ? previousArea : "";

    const tags = defaultTags;

    const container = document.getElementById("tag-filters");
    container.replaceChildren();
    
    container.classList.toggle("expanded", tagsExpanded);

    const tagRail = document.createElement("div");
    tagRail.className = "tag-rail";
    
    container.appendChild(tagRail);
    
    tags.forEach(tag => {
        const button = document.createElement("button");

        button.textContent = tag;
        button.className = `filter-tag ${tagColor(tag)}`;

        button.classList.toggle(
            "active", selectedTags.has(tag)
        );

        button.onclick = () => {
            if (selectedTags.has(tag)) {
                selectedTags.delete(tag);
            } else {
                selectedTags.add(tag);
            }

            renderSpots();
        };

        tagRail.appendChild(button);
    });
    
    const clearButton = document.createElement("button");

    clearButton.type = "button";
    clearButton.className = "clear-tags";
    clearButton.textContent = "×";
    clearButton.setAttribute("aria-label", "Clear tag filters");
    clearButton.disabled = !selectedTags.size;
    
    clearButton.onclick = () => {
        selectedTags.clear();
        renderSpots();
    };
    
    container.appendChild(clearButton);
    
    const expandButton = document.createElement("button");

    expandButton.type = "button";
    expandButton.className = "expand-tags";
    expandButton.textContent = tagsExpanded ? "⌃" : "⌄";
    
    expandButton.setAttribute("aria-label", "Expand tags");
    expandButton.setAttribute("aria-expanded", tagsExpanded);
    
    expandButton.onclick = () => {
        tagsExpanded = !tagsExpanded;
    
        container.classList.toggle("expanded", tagsExpanded);
    
        expandButton.textContent = tagsExpanded ? "⌃" : "⌄";
        expandButton.setAttribute("aria-expanded", tagsExpanded);
    };
    
    container.appendChild(expandButton);
}

function matchesFilters(spot) {
    const query = document.getElementById("search")
        .value.toLowerCase();

    const area = document.getElementById("area-filter").value;
    const status = document.getElementById("status-filter").value;

    const text = [
        spot.name, spot.area, spot.notes, ...spot.tags
    ].join(" ").toLowerCase();

    return text.includes(query)
        && (!area || getSpotArea(spot) === area)
        && (!status
            || status === "open" && spot.isOpen
            || status === "soon" && spot.closingSoon
            || status === "opening" && spot.openingSoon
            || status === "closed" && spot.status === "Closed"
            || status === "unknown" && spot.status === "Hours unknown")
        && (!selectedTags.size
            || spot.tags.some(tag => selectedTags.has(tag)));
}

function sortSpots(a, b) {
    const sort = document.getElementById("sort-filter").value;

    if (sort === "favorites" && a.favorite !== b.favorite) {
        return Number(b.favorite) - Number(a.favorite);
    }

    if (sort === "visited" && a.visited !== b.visited) {
        return Number(b.visited) - Number(a.visited);
    }

    if (sort === "unvisited" && a.visited !== b.visited) {
        return Number(a.visited) - Number(b.visited);
    }

    return (a.minutesUntilClose ?? 999999)
        - (b.minutesUntilClose ?? 999999)
        || (a.minutesUntilOpen ?? 999999)
        - (b.minutesUntilOpen ?? 999999)
        || a.name.localeCompare(b.name);
}

function spotIcon(name) {
    const icons = {
        maps: `
            <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/>
            <circle cx="12" cy="10" r="3"/>
        `,
        visited: `
            <circle cx="12" cy="12" r="9"/>
            <path d="m8 12 3 3 5-6"/>
        `,
        edit: `
            <path d="m15 5 4 4M4 20l5-1L21 7l-4-4L5 15Z"/>
        `,
        clock: `
            <circle cx="12" cy="12" r="9"/>
            <path d="M12 7v5l3 2"/>
        `,
    };

    return `
        <svg viewBox="0 0 24 24"
             width="19" height="19"
             fill="none"
             stroke="currentColor"
             stroke-width="1.7"
             stroke-linecap="round"
             stroke-linejoin="round"
             aria-hidden="true">
            ${icons[name]}
        </svg>
    `;
}

let focusedSpotId;

function renderSpots() {
    renderFilters();
    const list = document.getElementById("spot-list");

    const sortedSpots = spots.map(spot => ({
        ...spot,
        ...getSpotStatus(spot)
    })).sort(sortSpots);
    
    const renderCard = spot => `
        <article class="spot-card
            ${spot.closingSoon ? "closing-soon" : ""}
            ${focusedSpotId === encodeURIComponent(spot.row_id)
                ? "is-focused" : ""}"
            data-spot-id="${encodeURIComponent(spot.row_id)}">
            
            <div class="spot-header">
                <span class="status ${spot.openingSoon
                    ? 'opening'
                    : spot.isOpen ? 'open' : 'closed'}">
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
                ${spotIcon("maps")}
                <span>${escapeHTML(shortAddress(spot))}</span>
            </p>
            
            <p class="spot-hours">
                ${spotIcon("clock")}
                <span>
                    ${escapeHTML(spot.todayHours || spot.hours || "Hours unknown")}
                </span>
            </p>
            
            <p class="compact-info">
                ${spotIcon("maps")}
            
                <span class="compact-location">
                    ${escapeHTML(compactAddress(spot))}
                </span>
            
                <span class="compact-dot">·</span>
            
                <span class="compact-hours">
                    ${escapeHTML(spot.todayHours || "Hours unknown")}
                </span>
            </p>

            <div class="tags">
                ${spot.tags.map(tag => `
                    <span class="tag ${tagColor(tag)}">
                        ${escapeHTML(tag)}
                    </span>
                `).join("")}
            </div>

            <p class="notes">${escapeHTML(spot.notes)}</p>

            <div class="payments">
                <span>Cash ${paymentIcons[spot.cash]}</span>
                <span>Card ${paymentIcons[spot.card]}</span>
                <span>Tap ${paymentIcons[spot.tap_to_pay]}</span>
            </div>

            <div class="spot-actions">
                <button data-action="maps"
                        data-id="${encodeURIComponent(spot.row_id)}"
                        aria-label="Open Maps">
                    ${spotIcon("maps")}
                </button>
            
                <button data-action="visited"
                        data-id="${encodeURIComponent(spot.row_id)}"
                        class="${spot.visited ? 'visited' : ''}"
                        aria-label="Mark visited"
                        aria-pressed="${spot.visited}">
                    ${spotIcon("visited")}
                </button>
            
                <button data-action="edit"
                        data-id="${encodeURIComponent(spot.row_id)}"
                        aria-label="Edit spot">
                    ${spotIcon("edit")}
                </button>
            </div>
        </article>
    `;
    
    const sections = [
        {
            title: "Closing soon",
            color: "pink",
            match: s => s.closingSoon
        },
        {
            title: "Open now",
            color: "green",
            match: s => s.isOpen && !s.closingSoon
        },
        {
            title: "Opening soon",
            color: "blue",
            match: s => s.openingSoon
        },
        {
            title: "Closed",
            color: "muted",
            match: s => s.status === "Closed"
        },
        {
            title: "Hours unknown",
            color: "purple",
            match: s => s.status === "Hours unknown"
        }
    ];
    
    const visible = sortedSpots.filter(matchesFilters);
        
    const firstSpot = sections
        .flatMap(section => visible.filter(section.match))[0];
    
    if (
        focusedSpotId === undefined ||
        (focusedSpotId !== null &&
         !visible.some(spot =>
             encodeURIComponent(spot.row_id) === focusedSpotId))
    ) {
        focusedSpotId = firstSpot
            ? encodeURIComponent(firstSpot.row_id)
            : undefined;
    }
    
    list.innerHTML = sections.map(section => {
        const items = visible.filter(section.match);
    
        if (!items.length) return "";
    
        return `
            <section class="spot-section">
        
                <div class="spot-section-heading">
                    <h3 class="section-heading ${section.color}">
                        ${section.title}
                    </h3>
                </div>
        
                ${items.map(renderCard).join("")}
        
            </section>
        `;
    }).join("") || "<p>No matching spots.</p>";
}

document.getElementById("spot-list")
    .addEventListener("click", event => {
        const card = event.target.closest(".spot-card");

        if (!card) return;
        if (event.target.closest("button, a")) return;

        focusSpot(
            card.classList.contains("is-focused")
                ? null
                : card
        );

        ignoreFocusScrollUntil = performance.now() + 1000;
    });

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
        
        if (action === "edit") {
            openSpotForm(spot);
            return;
        }
        
        if (action === "maps") {
            openMaps(spot);
            return;
        }
        
        if (action === "favorite") {
            spot.favorite = !spot.favorite;
        }

        if (action === "visited") {
            spot.visited = !spot.visited;
        }

        saveSpots();
        renderSpots();
        
    });
    
function openMaps(spot) {
    const saved = spot.maps_url?.trim();

    const url = saved && /^https?:\/\//i.test(saved)
        ? saved
        : "https://maps.apple.com/?q=" +
          encodeURIComponent(
              `${spot.name} ${spot.address || ""}`
          );

    window.open(url, "_blank", "noopener,noreferrer");
}
    
setInterval(renderSpots, 60000);

const spotDialog = document.getElementById("spot-dialog");
const spotForm = document.getElementById("spot-form");
const nameInput = spotForm.elements.namedItem("name");
const nameError = document.getElementById("name-error");

nameInput.addEventListener("invalid", event => {
  event.preventDefault();

  nameInput.classList.add("invalid");
  nameInput.setAttribute("aria-invalid", "true");
  nameError.hidden = false;

  nameInput.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
});

nameInput.addEventListener("input", () => {
  nameInput.classList.remove("invalid");
  nameInput.removeAttribute("aria-invalid");
  nameError.hidden = true;
});
const deleteButton = document.getElementById("delete-spot");

let editingId = null;

function openSpotForm(spot = null) {
    spotForm.reset();
    
    nameInput.classList.remove("invalid");
    nameInput.removeAttribute("aria-invalid");
    nameError.hidden = true;

    editingId = spot ? spot.row_id : null;

    document.getElementById("form-title").textContent =
        spot ? "Edit spot" : "Add spot";

    deleteButton.hidden = !spot;

    if (spot) {
        const values = {
            ...spot,
            tags: spot.tags.join(", "),
        };

        for (const [key, value] of Object.entries(values)) {
            const field = spotForm.elements.namedItem(key);

            if (field) field.value = value ?? "";
        }
    }
    
    loadHoursEditor(spot?.hours);
    
    updateLateTag();

    spotDialog.showModal();
}

document.getElementById("add-spot").onclick = () => {
    openSpotForm();
};

document.getElementById("cancel-spot").onclick = () => {
    spotDialog.close();
};

spotForm.addEventListener("submit", event => {
    event.preventDefault();

    const fields = Object.fromEntries(new FormData(spotForm));

    if (!fields.name.trim()) return;

    const existing = spots.find(
        spot => spot.row_id === editingId
    );

    const updatedSpot = {
        ...existing,
        row_id: editingId ?? crypto.randomUUID(),
        name: fields.name.trim(),
        maps_url: fields.maps_url.trim(),
        tags: fields.tags.split(",")
            .map(tag => tag.trim())
            .filter(Boolean),
        hours: hoursDraft,
        cash: fields.cash,
        card: fields.card,
        tap_to_pay: fields.tap_to_pay,
        notes: fields.notes,
        favorite: existing?.favorite ?? false,
        visited: existing?.visited ?? false,
        address: fields.address,
        coordinates: parseAppleMapsLink(fields.maps_url)?.coordinates || "",
        apple_place_id: parseAppleMapsLink(fields.maps_url)?.apple_place_id || ""
    };

    if (editingId) {
        spots = spots.map(spot =>
            spot.row_id === editingId ? updatedSpot : spot
        );
    } else {
        spots.push(updatedSpot);
    }

    saveSpots();
    renderSpots();
    spotDialog.close();
});

deleteButton.onclick = () => {
    if (!editingId || !confirm("Delete this spot?")) return;

    spots = spots.filter(spot => spot.row_id !== editingId);

    saveSpots();
    renderSpots();
    spotDialog.close();
};

document.getElementById("search")
    .addEventListener("input", renderSpots);

document.querySelectorAll("#filters select")
    .forEach(select => {
        select.addEventListener("change", renderSpots);
    });
    
function parseAppleMapsLink(link) {
    try {
        const url = new URL(link);

        if (url.hostname !== "maps.apple.com") {
            return null;
        }

        return {
            name: url.searchParams.get("name")
                || url.searchParams.get("q") || "",
            address: url.searchParams.get("address") || "",
            coordinates: url.searchParams.get("coordinate")
                || url.searchParams.get("ll") || "",
            apple_place_id:
                url.searchParams.get("place-id") || ""
        };
    } catch {
        return null;
    }
}

const mapsInput = spotForm.elements.namedItem("maps_url");

function autofillMaps() {
    const info = parseAppleMapsLink(mapsInput.value);

    if (!info) return;

    for (const key of ["name", "address"]) {
        const field = spotForm.elements.namedItem(key);

        if (!field.value && info[key]) {
            field.value = info[key];
        }
    }

    document.getElementById("import-status").textContent =
        info.name || info.address
            ? "✓ Location details imported"
            : "Link saved · No location details in URL";
}

mapsInput.addEventListener("change", autofillMaps);

mapsInput.addEventListener("paste", () => {
    setTimeout(autofillMaps, 0);
});

function updateConnection() {
    const status = document.getElementById("sync-status");

    status.textContent = navigator.onLine
        ? "Online" : "Offline";

    status.classList.toggle("online", navigator.onLine);
}

window.addEventListener("online", updateConnection);
window.addEventListener("offline", updateConnection);

updateConnection();

document.querySelectorAll(
    'input:not([type]), input[type="text"], input[type="url"], input[type="search"]'
).forEach(field => {
    const wrapper = document.createElement("span");
    wrapper.className = "clear-field";

    field.before(wrapper);
    wrapper.appendChild(field);

    if (!field.placeholder) {
        field.placeholder = " ";
    }

    const button = document.createElement("button");
    button.type = "button";
    button.className = "clear-input";
    button.textContent = "×";
    button.setAttribute(
        "aria-label",
        `Clear ${field.name || field.id || "text"}`
    );

    wrapper.appendChild(button);

    button.onclick = () => {
        field.value = "";

        field.dispatchEvent(
            new Event("input", { bubbles: true })
        );

        field.focus();
    };
});

function renderSpotTagPicker() {
    const field = spotForm.elements.namedItem("tags");
    const container = document.getElementById("spot-tag-picker");

    const selected = new Set(
        field.value.split(",")
            .map(tag => tag.trim())
            .filter(Boolean)
    );

    container.replaceChildren();

    defaultTags.forEach(tag => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = `tag-choice ${tagColor(tag)}`;
        button.textContent = tag;

        function update() {
            const active = selected.has(tag);

            button.classList.toggle("active", active);
            button.textContent = active ? `✓ ${tag}` : tag;

            button.setAttribute("aria-pressed", active);
            field.value = [...selected].join(", ");
        }

        button.onclick = () => {
            if (selected.has(tag)) {
                selected.delete(tag);
            } else {
                selected.add(tag);
            }

            update();
        };

        update();
        container.appendChild(button);
    });
}

function updateLateTag() {
    const days = Object.values(hoursDraft);

    const isLate = days.some(day =>
        day?.some(([open, close]) =>
            toMinutes(close) > 1320 ||
            toMinutes(close) < toMinutes(open)
        )
    );

    const field = spotForm.elements.namedItem("tags");
    const tags = new Set(
        field.value.split(",").map(t => t.trim()).filter(Boolean)
    );

    if (isLate) {
        tags.add("Open late");
    } else if (days.some(day => day !== null)) {
        tags.delete("Open late");
    }

    field.value = [...tags].join(", ");
    renderSpotTagPicker();
}

onHoursChanged = updateLateTag;

spotForm.querySelectorAll(
    'input[type="time"], [name="hours"]'
).forEach(field => {
    field.addEventListener("change", updateLateTag);
});

const filterPanel = document.getElementById("filter-panel");
const filterButton = document.getElementById("toggle-filters");

filterButton.onclick = () => {
    filterPanel.hidden = !filterPanel.hidden;

    filterButton.setAttribute(
        "aria-expanded", !filterPanel.hidden
    );
};

function shortAddress(spot) {
    if (!spot.address?.trim()) return "Address not set";

    const parts = spot.address.split(",")
        .map(part => part.trim())
        .filter(Boolean);

    const japanIndex = parts.findIndex(part =>
        /^Japan\b/i.test(part)
    );

    if (japanIndex >= 0) {
        return parts.slice(
            Math.max(0, japanIndex - 3),
            japanIndex
        ).join(", ");
    }

    return spot.address;
}

function compactAddress(spot) {
    if (!spot.address) {
        return spot.area || "Address not set";
    }

    const parts = spot.address
        .split(",")
        .map(part => part.trim()
            .replace(/〒?\d{3}-\d{4}/g, "")
            .trim())
        .filter(Boolean);

    const regionIndex = parts.findIndex(part =>
        /^(Tokyo|Osaka|Kyoto|Kanagawa|Chiba|Saitama|Hokkaido)( Prefecture| Metropolis)?$/i
            .test(part)
    );

    const ward = parts.find(part =>
        / (City|Ward)$|-ku$/i.test(part)
    );

    if (regionIndex !== -1) {
        const region = parts[regionIndex]
            .replace(/ Prefecture| Metropolis/i, "");

        const district = ward ||
            parts[regionIndex - 1];

        if (district && district !== region &&
            !/\d|Japan/i.test(district)) {
            return `${district.replace(/ (City|Ward)$|-ku$/i, "")}, ${region}`;
        }

        return region;
    }

    return shortAddress(spot);
}

function getSpotArea(spot) {
    return shortAddress(spot)
        .split(",")[0]
        .trim()
        .replace(/\s+\d+\s*[-–]?\s*ch[oō]me.*$/i, "");
}

let ignoreFocusScrollUntil = 0;

function focusSpot(card) {
    const newId = card?.dataset.spotId ?? null;

    if (focusedSpotId === newId) return;

    const previousTop = card?.getBoundingClientRect().top;

    focusedSpotId = newId;
    ignoreFocusScrollUntil = performance.now() + 350;

    document.querySelectorAll(".spot-card")
        .forEach(item => {
            item.classList.toggle(
                "is-focused",
                item.dataset.spotId === focusedSpotId
            );
        });

    if (card) {
        const newTop = card.getBoundingClientRect().top;

        window.scrollBy({
            top: newTop - previousTop,
            behavior: "instant"
        });
    }
}

let focusScrollTimer;

window.addEventListener("scroll", () => {
    clearTimeout(focusScrollTimer);

    if (performance.now() < ignoreFocusScrollUntil) return;

    focusScrollTimer = setTimeout(() => {
        if (performance.now() < ignoreFocusScrollUntil) return;
        if (document.querySelector("dialog[open]")) return;

        const focusPoint = window.innerHeight * 0.45;

        let closestCard = null;
        let closestDistance = Infinity;

        document.querySelectorAll(".spot-card")
            .forEach(card => {
                const rect = card.getBoundingClientRect();

                if (rect.bottom <= 0 ||
                    rect.top >= window.innerHeight) return;

                const distance = Math.max(
                    rect.top - focusPoint,
                    focusPoint - rect.bottom,
                    0
                );

                if (distance < closestDistance) {
                    closestCard = card;
                    closestDistance = distance;
                }
            });

        if (closestCard) focusSpot(closestCard);

    }, 180);

}, { passive: true });