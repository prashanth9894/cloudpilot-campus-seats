const list = document.querySelector("#list");
const notice = document.querySelector("#notice");
const refresh = document.querySelector("#refresh");
const mine = document.querySelector("#mine");
function filterBookings() {
  let visible = 0;
  for (const card of list.querySelectorAll("article")) {
    card.hidden =
      mine.checked && card.querySelector("button").dataset.reserved !== "true";
    if (!card.hidden) visible++;
  }
  if (mine.checked && !visible)
    notice.textContent =
      "You have no bookings. Uncheck the filter to see all sessions.";
}
mine.addEventListener("change", () => {
  notice.textContent = mine.checked ? "Your bookings." : "All sessions.";
  filterBookings();
});
let busy = false;

async function load(event) {
  if (busy) return;
  busy = true;
  const target = event?.target?.dataset?.id;
  document
    .querySelectorAll("button")
    .forEach((button) => (button.disabled = true));
  notice.textContent = target
    ? "Updating reservation…"
    : "Checking availability…";
  try {
    const visitor =
      localStorage.getItem("campus-visitor") || crypto.randomUUID();
    localStorage.setItem("campus-visitor", visitor);
    const headers = { "X-Visitor": visitor };
    let message = "";
    if (target) {
      const cancel = event.target.dataset.reserved === "true";
      const result = await fetch("/api/events/" + target + "/seat", {
        headers,
        method: cancel ? "DELETE" : "PUT",
        signal: AbortSignal.timeout(10000),
      });
      if (!result.ok && result.status !== 409) throw Error();
      message =
        result.status === 409
          ? "The last seat has just been booked."
          : cancel
            ? "Booking cancelled."
            : "Your seat is reserved.";
    }
    const res = await fetch("/api/events", {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw Error();
    const rows = await res.json();
    list.replaceChildren();
    document.querySelector("#count").textContent = rows.filter(
      (row) => row.reserved,
    ).length;
    for (const row of rows) {
      const card = document.querySelector("#card").content.cloneNode(true);
      card.querySelector("h3").textContent = row.title;
      card.querySelector("time").textContent = row.starts;
      card.querySelector("small").textContent = row.room;
      card.querySelector("span").textContent =
        row.remaining + " of " + row.capacity + " free";
      const button = card.querySelector("button");
      button.dataset.id = row.id;
      button.dataset.reserved = row.reserved;
      button.textContent = row.reserved
        ? "Cancel booking"
        : row.remaining
          ? "Book a seat"
          : "Full";
      button.setAttribute("aria-label", button.textContent + " · " + row.title);
      button.classList.toggle("booked", row.reserved);
      button.disabled = !row.reserved && !row.remaining;
      button.addEventListener("click", load);
      list.append(card);
    }
    notice.textContent = message || "Availability updated.";
    filterBookings();
    if (target && mine.checked) mine.focus();
    else if (target) list.querySelector('[data-id="' + target + '"]')?.focus();
  } catch {
    notice.textContent =
      "Could not confirm bookings. Enable browser storage and refresh to retry.";
  } finally {
    busy = false;
    refresh.disabled = false;
  }
}
refresh.addEventListener("click", load);
load();
