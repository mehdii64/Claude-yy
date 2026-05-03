(function () {
  "use strict";

  const STORAGE_KEY = "pill-reminder.pills.v1";
  const TAKEN_KEY = "pill-reminder.taken.v1";
  const NOTIFIED_KEY = "pill-reminder.notified.v1";

  const form = document.getElementById("pill-form");
  const nameInput = document.getElementById("name");
  const doseInput = document.getElementById("dose");
  const notesInput = document.getElementById("notes");
  const timesList = document.getElementById("times-list");
  const addTimeBtn = document.getElementById("add-time");
  const pillsListEl = document.getElementById("pills-list");
  const pillsEmptyEl = document.getElementById("pills-empty");
  const scheduleListEl = document.getElementById("schedule-list");
  const scheduleEmptyEl = document.getElementById("schedule-empty");
  const todayDateEl = document.getElementById("today-date");
  const notifyBtn = document.getElementById("notify-btn");

  const pillItemTpl = document.getElementById("pill-item-template");
  const scheduleItemTpl = document.getElementById("schedule-item-template");

  let pills = loadPills();
  let takenToday = loadTakenToday();
  let notifiedToday = loadNotifiedToday();

  function loadPills() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function savePills() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pills));
  }

  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }

  function loadDayMap(key) {
    try {
      const raw = localStorage.getItem(key);
      const data = raw ? JSON.parse(raw) : null;
      if (data && data.date === todayKey() && Array.isArray(data.entries)) {
        return new Set(data.entries);
      }
    } catch {
      // ignore
    }
    return new Set();
  }

  function saveDayMap(key, set) {
    localStorage.setItem(
      key,
      JSON.stringify({ date: todayKey(), entries: Array.from(set) })
    );
  }

  function loadTakenToday() {
    return loadDayMap(TAKEN_KEY);
  }

  function loadNotifiedToday() {
    return loadDayMap(NOTIFIED_KEY);
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function formatTime(hhmm) {
    const [h, m] = hhmm.split(":").map(Number);
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  function formatDate(d) {
    return d.toLocaleDateString([], {
      weekday: "long",
      month: "short",
      day: "numeric",
    });
  }

  function addTimeRow(value) {
    const row = document.createElement("div");
    row.className = "time-row";
    const input = document.createElement("input");
    input.type = "time";
    input.className = "time-input";
    input.required = true;
    if (value) input.value = value;
    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "btn btn-icon remove-time";
    removeBtn.setAttribute("aria-label", "Remove time");
    removeBtn.innerHTML = "&times;";
    row.appendChild(input);
    row.appendChild(removeBtn);
    timesList.appendChild(row);
  }

  function collectTimes() {
    const inputs = timesList.querySelectorAll(".time-input");
    const values = [];
    inputs.forEach((i) => {
      if (i.value) values.push(i.value);
    });
    return Array.from(new Set(values)).sort();
  }

  function resetForm() {
    form.reset();
    timesList.innerHTML = "";
    addTimeRow();
  }

  function renderPills() {
    pillsListEl.innerHTML = "";
    if (pills.length === 0) {
      pillsEmptyEl.style.display = "";
      return;
    }
    pillsEmptyEl.style.display = "none";

    const sorted = [...pills].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
    );

    sorted.forEach((pill) => {
      const node = pillItemTpl.content.firstElementChild.cloneNode(true);
      node.dataset.id = pill.id;
      node.querySelector(".pill-name").textContent = pill.name;
      node.querySelector(".pill-dose").textContent = pill.dose
        ? `· ${pill.dose}`
        : "";
      node.querySelector(".pill-times").textContent = pill.times.length
        ? `· ${pill.times.map(formatTime).join(", ")}`
        : "";
      node.querySelector(".pill-notes").textContent = pill.notes
        ? `· ${pill.notes}`
        : "";
      pillsListEl.appendChild(node);
    });
  }

  function buildScheduleEntries() {
    const entries = [];
    pills.forEach((pill) => {
      pill.times.forEach((time) => {
        entries.push({
          id: `${pill.id}@${time}`,
          pillId: pill.id,
          name: pill.name,
          dose: pill.dose,
          time,
        });
      });
    });
    entries.sort((a, b) => a.time.localeCompare(b.time));
    return entries;
  }

  function isDue(time) {
    const now = new Date();
    const [h, m] = time.split(":").map(Number);
    const due = new Date();
    due.setHours(h, m, 0, 0);
    const diffMin = (now - due) / 60000;
    return diffMin >= 0 && diffMin <= 30;
  }

  function isPast(time) {
    const now = new Date();
    const [h, m] = time.split(":").map(Number);
    const due = new Date();
    due.setHours(h, m, 0, 0);
    return now >= due;
  }

  function renderSchedule() {
    todayDateEl.textContent = formatDate(new Date());
    scheduleListEl.innerHTML = "";

    const entries = buildScheduleEntries();
    if (entries.length === 0) {
      scheduleEmptyEl.style.display = "";
      return;
    }
    scheduleEmptyEl.style.display = "none";

    entries.forEach((entry) => {
      const node = scheduleItemTpl.content.firstElementChild.cloneNode(true);
      node.dataset.id = entry.id;
      node.querySelector(".schedule-time").textContent = formatTime(entry.time);
      node.querySelector(".schedule-name").textContent = entry.name;
      node.querySelector(".schedule-dose").textContent = entry.dose || "";

      const taken = takenToday.has(entry.id);
      const takeBtn = node.querySelector(".take-btn");
      if (taken) {
        node.classList.add("is-taken");
        takeBtn.textContent = "Taken";
        takeBtn.disabled = true;
      } else if (isDue(entry.time)) {
        node.classList.add("is-due");
      }

      scheduleListEl.appendChild(node);
    });
  }

  function render() {
    renderPills();
    renderSchedule();
  }

  // --- Event handlers -------------------------------------------------------

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    const times = collectTimes();
    if (!name || times.length === 0) return;

    pills.push({
      id: uid(),
      name,
      dose: doseInput.value.trim(),
      notes: notesInput.value.trim(),
      times,
      createdAt: Date.now(),
    });
    savePills();
    resetForm();
    render();
  });

  addTimeBtn.addEventListener("click", () => addTimeRow());

  timesList.addEventListener("click", (e) => {
    const btn = e.target.closest(".remove-time");
    if (!btn) return;
    const rows = timesList.querySelectorAll(".time-row");
    if (rows.length === 1) {
      // keep one row, just clear it
      rows[0].querySelector(".time-input").value = "";
      return;
    }
    btn.parentElement.remove();
  });

  pillsListEl.addEventListener("click", (e) => {
    const btn = e.target.closest(".delete-pill");
    if (!btn) return;
    const li = btn.closest(".pill-item");
    if (!li) return;
    const id = li.dataset.id;
    if (!confirm("Delete this pill?")) return;
    pills = pills.filter((p) => p.id !== id);
    savePills();
    render();
  });

  scheduleListEl.addEventListener("click", (e) => {
    const btn = e.target.closest(".take-btn");
    if (!btn) return;
    const li = btn.closest(".schedule-item");
    if (!li) return;
    takenToday.add(li.dataset.id);
    saveDayMap(TAKEN_KEY, takenToday);
    render();
  });

  // --- Notifications --------------------------------------------------------

  function updateNotifyBtn() {
    if (!("Notification" in window)) {
      notifyBtn.textContent = "Notifications unsupported";
      notifyBtn.disabled = true;
      return;
    }
    if (Notification.permission === "granted") {
      notifyBtn.textContent = "Notifications on";
      notifyBtn.classList.add("is-on");
    } else if (Notification.permission === "denied") {
      notifyBtn.textContent = "Notifications blocked";
      notifyBtn.disabled = true;
    } else {
      notifyBtn.textContent = "Enable notifications";
    }
  }

  notifyBtn.addEventListener("click", async () => {
    if (!("Notification" in window)) return;
    if (Notification.permission === "granted") return;
    try {
      await Notification.requestPermission();
    } catch {
      // ignore
    }
    updateNotifyBtn();
  });

  function notify(entry) {
    if (!("Notification" in window)) return;
    if (Notification.permission !== "granted") return;
    try {
      new Notification("Time to take your pill", {
        body: `${entry.name}${entry.dose ? " — " + entry.dose : ""} at ${formatTime(entry.time)}`,
        tag: entry.id,
      });
    } catch {
      // ignore
    }
  }

  function checkReminders() {
    // Reload in case the day rolled over while the tab stayed open.
    takenToday = loadTakenToday();
    notifiedToday = loadNotifiedToday();
    const entries = buildScheduleEntries();
    entries.forEach((entry) => {
      if (takenToday.has(entry.id)) return;
      if (notifiedToday.has(entry.id)) return;
      if (isDue(entry.time) || isPast(entry.time)) {
        if (isDue(entry.time)) {
          notify(entry);
        }
        notifiedToday.add(entry.id);
        saveDayMap(NOTIFIED_KEY, notifiedToday);
      }
    });
    renderSchedule();
  }

  // --- Boot -----------------------------------------------------------------

  addTimeRow();
  render();
  updateNotifyBtn();

  // Re-check schedule every 30s so due/past styling and notifications update.
  setInterval(checkReminders, 30 * 1000);
  checkReminders();

  // Refresh when tab regains focus (e.g. crossed midnight).
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      takenToday = loadTakenToday();
      notifiedToday = loadNotifiedToday();
      render();
    }
  });
})();
