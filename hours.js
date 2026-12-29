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
let expandedDay = null;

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

        const accordion = document.createElement("details");
            accordion.className = "day-accordion";
            accordion.open = expandedDay === day;
            
            const summary = document.createElement("summary");
            
            const dayName = document.createElement("span");
            dayName.className = "day-name";
            dayName.textContent = day;
            
            const hoursText = document.createElement("span");
            hoursText.className = "day-hours";
            hoursText.textContent = formatDayHours(hoursDraft[day]);
            
            summary.append(dayName, hoursText);
            accordion.append(summary, renderWeeklyDay(day));
            
            summary.onclick = event => {
              event.preventDefault();
            
              expandedDay = accordion.open ? null : day;
            
              weekly.querySelectorAll("details").forEach(item => {
                item.open = item === accordion && expandedDay === day;
              });
            };
            
            accordion.addEventListener("change", () => {
              hoursText.textContent = formatDayHours(hoursDraft[day]);
            });
            
            weekly.appendChild(accordion);
    });
}

function loadHoursEditor(hours) {
    expandedDay = null;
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
    
    function renderWeeklyDay(day) {
    const container = document.createElement("div");
    container.className = "weekly-day";

    const hours = hoursDraft[day];

    container.innerHTML = `
        <div class="weekly-day-header">
            <strong>${day}</strong>

            <select aria-label="${day} hours">
                <option value="unknown">Unknown</option>
                <option value="closed">Closed</option>
                <option value="all-day">24 hours</option>
                <option value="custom">Custom hours</option>
            </select>
        </div>
    `;

    const select = container.querySelector("select");

    select.value = hours === null ? "unknown"
        : !hours.length ? "closed"
        : formatDayHours(hours) === "24 hours"
            ? "all-day"
            : "custom";

    select.onchange = () => {
        switch (select.value) {
            case "unknown":
                hoursDraft[day] = null;
                break;

            case "closed":
                hoursDraft[day] = [];
                break;

            case "all-day":
                hoursDraft[day] = [["00:00", "24:00"]];
                break;

            case "custom":
                hoursDraft[day] = [["", ""]];
                break;
        }

        renderHoursEditor();
        onHoursChanged();
    };

    if (select.value !== "custom") return container;

    hours.forEach((range, index) => {
        const row = document.createElement("div");
        row.className = "shift-row";

        row.innerHTML = `
            <input type="time" required aria-label="Opens">
            <span>–</span>
            <input type="time" required aria-label="Closes">
            <button type="button" aria-label="Remove shift">×</button>
        `;

        const [open, close] = row.querySelectorAll("input");

        open.value = range[0];
        close.value = range[1] === "24:00" ? "00:00" : range[1];

        function updateShift() {
            close.setCustomValidity(
                open.value && open.value === close.value
                    ? "Opening and closing times must differ."
                    : ""
            );

            hoursDraft[day] = hoursDraft[day].map(
                (item, i) => i === index
                    ? [open.value, close.value]
                    : item
            );

            onHoursChanged();
        }

        open.onchange = updateShift;
        close.onchange = updateShift;

        row.querySelector("button").onclick = () => {
            const remaining = hoursDraft[day]
                .filter((_, i) => i !== index);

            hoursDraft[day] = remaining.length
                ? remaining : null;

            renderHoursEditor();
            onHoursChanged();
        };

        container.appendChild(row);
    });

    const addShift = document.createElement("button");
    addShift.type = "button";
    addShift.className = "add-shift";
    addShift.textContent = "+ Add shift";

    addShift.onclick = () => {
        hoursDraft[day] = [...hoursDraft[day], ["", ""]];
        renderHoursEditor();
    };

    container.appendChild(addShift);

    return container;
}