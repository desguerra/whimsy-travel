const WEEK_DAYS = [
    "sun", "mon", "tue", "wed",
    "thu", "fri", "sat"
];

function parseDayHours(value) {
    const text = String(value || "").trim();

    if (!text || /^(hours )?unknown$/i.test(text)) {
        return null;
    }

    if (/^closed$/i.test(text)) return [];

    if (/^(open )?24 hours$/i.test(text)) {
        return [["00:00", "24:00"]];
    }

    return text.split(",").map(range => {
        const match = range.trim().match(
            /^(\d{2}:\d{2})\s*[–—-]\s*(\d{2}:\d{2})$/
        );

        if (!match) throw new Error("Invalid hours");

        const valid = (time, end) =>
            /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
            || (end && time === "24:00");

        if (!valid(match[1], false) ||
            !valid(match[2], true) ||
            match[1] === match[2]) {
            throw new Error("Invalid hours");
        }

        return [match[1], match[2]];
    });
}

function normalizeHours(hours) {
    if (hours && typeof hours === "object") {
        return Object.fromEntries(
            WEEK_DAYS.map(day => [day, hours[day] ?? null])
        );
    }

    let daily = null;

    try {
        daily = parseDayHours(hours);
    } catch {}

    return Object.fromEntries(
        WEEK_DAYS.map(day => [day, daily])
    );
}

function formatDayHours(hours) {
    if (hours === null) return "Hours unknown";
    if (!hours.length) return "Closed";

    if (hours.length === 1 &&
        hours[0][0] === "00:00" &&
        hours[0][1] === "24:00") {
        return "24 hours";
    }

    return hours.map(range => range.join("–")).join(", ");
}

let hoursDraft = normalizeHours(null);
let regularHours = null;
let onHoursChanged = () => {};

function renderHoursEditor() {
    const closed = document.getElementById("closed-days");
    const weekly = document.getElementById("weekly-hours");

    closed.replaceChildren();
    weekly.replaceChildren();

    WEEK_DAYS.forEach(day => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "day-chip";
        button.textContent = day;

        const isClosed = hoursDraft[day]?.length === 0;
        button.classList.toggle("active", isClosed);

        button.onclick = () => {
            hoursDraft[day] = isClosed ? regularHours : [];
            renderHoursEditor();
            onHoursChanged();
        };

        closed.appendChild(button);

        const row = document.createElement("label");
        row.className = "weekly-row";

        const name = document.createElement("span");
        name.textContent = day;

        const input = document.createElement("input");
        input.value = formatDayHours(hoursDraft[day]);

        input.onchange = () => {
            try {
                hoursDraft[day] = parseDayHours(input.value);
                renderHoursEditor();
                onHoursChanged();
            } catch {
                alert("Use HH:MM–HH:MM, Closed, or 24 hours.");
                input.value = formatDayHours(hoursDraft[day]);
            }
        };

        row.append(name, input);
        weekly.appendChild(row);
    });
}

function loadHoursEditor(hours) {
    hoursDraft = normalizeHours(hours);

    regularHours = Object.values(hoursDraft)
        .find(day => day?.length) || null;

    const allDay = formatDayHours(regularHours) === "24 hours";

    document.getElementById("open-24").checked = allDay;

    document.getElementById("regular-open").value =
        allDay ? "" : regularHours?.[0]?.[0] || "";

    document.getElementById("regular-close").value =
        allDay ? "" : regularHours?.[0]?.[1] || "";

    document.getElementById("regular-hours").hidden = allDay;

    renderHoursEditor();
}

function updateRegularHours() {
    const allDay = document.getElementById("open-24").checked;
    const open = document.getElementById("regular-open").value;
    const close = document.getElementById("regular-close").value;

    if (!allDay && open && open === close) {
        alert("Use Open 24 hours for an all-day schedule.");
        return;
    }

    regularHours = allDay
        ? [["00:00", "24:00"]]
        : open && close ? [[open, close]] : null;

    document.getElementById("regular-hours").hidden = allDay;

    WEEK_DAYS.forEach(day => {
        // Preserve closed days.
        if (hoursDraft[day]?.length !== 0) {
            hoursDraft[day] = regularHours;
        }
    });

    renderHoursEditor();
    onHoursChanged();
}

["open-24", "regular-open", "regular-close"]
    .forEach(id => {
        document.getElementById(id)
            .addEventListener("change", updateRegularHours);
    });