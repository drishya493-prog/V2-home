
(() => {
  const $ = id => document.getElementById(id);
  const STORE = "adaptiveHomeV2Data";

  const blank = {
    members: [],
    activities: [],
    routines: [],
    decisions: {}
  };

  let data;

  try {
    data = {
      ...blank,
      ...JSON.parse(localStorage.getItem(STORE) || "{}")
    };
  } catch {
    data = { ...blank };
  }

  const save = () => {
    localStorage.setItem(STORE, JSON.stringify(data));
  };

  const safe = value =>
    String(value ?? "").replace(/[&<>"']/g, ch => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[ch]));

  const timeLabel = time => {
    if (!time) return "";
    const [h, m] = time.split(":").map(Number);
    return `${(h % 12) || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
  };

  let toastTimer;

  function toast(message) {
    $("toast").textContent = message;
    $("toast").classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(
      () => $("toast").classList.remove("show"),
      2300
    );
  }

  function showPage(page) {
    document.querySelectorAll(".page").forEach(el =>
      el.classList.toggle("active", el.id === page)
    );

    document.querySelectorAll(".nav-btn").forEach(el =>
      el.classList.toggle("active", el.dataset.page === page)
    );

    const labels = {
      overview: "Overview",
      members: "Household members",
      activities: "Daily schedules",
      routines: "Automation routines",
      recommendations: "AI recommendations"
    };

    $("pageTitle").textContent = labels[page] || "Overview";
    $("breadcrumb").textContent =
      `YOUR HOME / ${(labels[page] || "Overview").toUpperCase()}`;

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  document.querySelectorAll("[data-page]").forEach(btn =>
    btn.addEventListener("click", () => showPage(btn.dataset.page))
  );

  document.querySelectorAll("[data-open]").forEach(btn =>
    btn.addEventListener("click", () => showPage(btn.dataset.open))
  );

  function card(title, detail, id, type) {
    return `
      <div class="data-card">
        <div>
          <strong>${safe(title)}</strong>
          <small>${safe(detail)}</small>
        </div>
        <button class="delete-btn"
          data-delete="${type}"
          data-id="${safe(id)}">Delete</button>
      </div>`;
  }

  function render() {
    $("memberCount").textContent = data.members.length;
    $("activityCount").textContent = data.activities.length;
    $("routineCount").textContent = data.routines.length;
    $("conflictCount").textContent =
      $("conflictCount").dataset.value || "—";

    $("memberList").innerHTML = data.members.length
      ? data.members.map(m =>
          card(m.name, `${m.room} · ${m.preference || "No preference added"}`, m.id, "member")
        ).join("")
      : '<p class="empty-state">No members added yet.</p>';

    $("activityList").innerHTML = data.activities.length
      ? data.activities.slice()
          .sort((a, b) => a.start.localeCompare(b.start))
          .map(a => card(
            `${a.activity} · ${a.memberName}`,
            `${a.room} · ${timeLabel(a.start)}–${timeLabel(a.end)}`,
            a.id, "activity"
          )).join("")
      : '<p class="empty-state">No activities added yet.</p>';

    $("routineList").innerHTML = data.routines.length
      ? data.routines.slice()
          .sort((a, b) => a.time.localeCompare(b.time))
          .map(r => card(
            `${r.device} · ${r.action}`,
            `${r.room} · ${timeLabel(r.time)}`,
            r.id, "routine"
          )).join("")
      : '<p class="empty-state">No routines added yet.</p>';

    $("dashboardActivities").innerHTML = data.activities.length
      ? data.activities.slice()
          .sort((a, b) => a.start.localeCompare(b.start))
          .slice(0, 5)
          .map(a => card(
            `${a.activity} · ${a.memberName}`,
            `${a.room} · ${timeLabel(a.start)}–${timeLabel(a.end)}`,
            a.id, "activity"
          )).join("")
      : '<p class="empty-state">No activities yet.</p>';

    $("dashboardRoutines").innerHTML = data.routines.length
      ? data.routines.slice()
          .sort((a, b) => a.time.localeCompare(b.time))
          .slice(0, 5)
          .map(r => card(
            `${r.device} · ${r.action}`,
            `${r.room} · ${timeLabel(r.time)}`,
            r.id, "routine"
          )).join("")
      : '<p class="empty-state">No routines added yet.</p>';

    const memberSelect = $("activityMember");
    const current = memberSelect.value;

    memberSelect.innerHTML =
      '<option value="">Choose a member</option>' +
      data.members.map(m =>
        `<option value="${safe(m.id)}">${safe(m.name)}</option>`
      ).join("");

    if (data.members.some(m => m.id === current)) {
      memberSelect.value = current;
    }
  }

  document.addEventListener("click", event => {
    const btn = event.target.closest("[data-delete]");
    if (!btn) return;

    const type = btn.dataset.delete;
    const id = btn.dataset.id;

    if (!confirm("Delete this item?")) return;

    const key = type === "member" ? "members"
      : type === "activity" ? "activities" : "routines";

    data[key] = data[key].filter(item => item.id !== id);

    if (type === "member") {
      data.activities =
        data.activities.filter(a => a.memberId !== id);
    }

    save();
    render();
    toast("Item deleted.");
  });

  $("memberForm").addEventListener("submit", e => {
    e.preventDefault();

    const name = $("memberName").value.trim();
    if (!name) return;

    data.members.push({
      id: crypto.randomUUID(),
      name,
      room: $("memberRoom").value,
      preference: $("memberPreference").value.trim()
    });

    save();
    e.target.reset();
    render();
    toast("Household member added.");
  });

  $("activityForm").addEventListener("submit", e => {
    e.preventDefault();

    const memberId = $("activityMember").value;
    const start = $("activityStart").value;
    const end = $("activityEnd").value;

    if (!memberId) {
      return toast("Please add a household member first.");
    }

    if (start >= end) {
      return toast("End time must be later than start time.");
    }

    const member = data.members.find(m => m.id === memberId);

    data.activities.push({
      id: crypto.randomUUID(),
      memberId,
      memberName: member.name,
      activity: $("activityName").value.trim(),
      room: $("activityRoom").value,
      start,
      end
    });

    save();
    e.target.reset();
    render();
    toast("Activity added.");
  });

  $("routineForm").addEventListener("submit", e => {
    e.preventDefault();

    data.routines.push({
      id: crypto.randomUUID(),
      device: $("device").value.trim(),
      room: $("routineRoom").value,
      action: $("routineAction").value,
      time: $("routineTime").value
    });

    save();
    e.target.reset();
    render();
    toast("Automation routine added.");
  });

  function minutes(time) {
    const [h, m] = time.split(":").map(Number);
    return h * 60 + m;
  }

  $("detectBtn").addEventListener("click", () => {
    const conflicts = [];

    data.routines.forEach(r => {
      const rt = minutes(r.time);

      data.activities.forEach(a => {
        if (a.room !== r.room) return;

        if (rt >= minutes(a.start) && rt < minutes(a.end)) {
          conflicts.push({ routine: r, activity: a });
        }
      });
    });

    $("conflictCount").textContent = conflicts.length;
    $("conflictCount").dataset.value = conflicts.length;

    if (!data.activities.length || !data.routines.length) {
      $("analysisSummary").textContent =
        "Add at least one activity and one automation routine first.";
      $("conflictResults").innerHTML = "";
      return;
    }

    $("analysisSummary").textContent = conflicts.length
      ? `Found ${conflicts.length} possible schedule conflict(s). Review the suggestions below.`
      : "No matching room-and-time conflicts found.";

    $("conflictResults").innerHTML = conflicts.map((c, i) => {
      const key = `${c.routine.id}_${c.activity.id}`;

      return `
        <article class="conflict-card">
          <span class="warning-tag">POSSIBLE CONFLICT ${i + 1}</span>

          <h3>${safe(c.routine.room)} · ${safe(timeLabel(c.routine.time))}</h3>

          <p>
            <strong>${safe(c.activity.memberName)}</strong>
            plans to ${safe(c.activity.activity.toLowerCase())}
            from ${safe(timeLabel(c.activity.start))}
            to ${safe(timeLabel(c.activity.end))}.
            Meanwhile, <strong>${safe(c.routine.device)}</strong>
            is scheduled to ${safe(c.routine.action.toLowerCase())}
            at ${safe(timeLabel(c.routine.time))}.
          </p>

          <div class="recommendation">
            <strong>Suggested options</strong>

            <label>
              <input type="radio" name="choice-${i}"
                value="Delay the routine until the activity ends">
              Delay until ${safe(timeLabel(c.activity.end))}
            </label>

            <label>
              <input type="radio" name="choice-${i}"
                value="Keep the routine as it is">
              Keep the routine as it is
            </label>

            <label>
              <input type="radio" name="choice-${i}"
                value="Review this routine manually">
              Review this routine manually
            </label>

            <button class="primary-btn"
              data-approve="${safe(key)}"
              data-choice="${i}">
              Save my decision
            </button>
          </div>
        </article>`;
    }).join("");
  });

  document.addEventListener("click", event => {
    const btn = event.target.closest("[data-approve]");
    if (!btn) return;

    const selected = document.querySelector(
      `input[name="choice-${btn.dataset.choice}"]:checked`
    );

    if (!selected) {
      return toast("Choose an option first.");
    }

    data.decisions[btn.dataset.approve] = selected.value;
    save();
    toast("Your decision has been saved.");
  });

  render();
})();
