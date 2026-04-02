// ================= AUTH =================
function doLogin() {
  let name = document.getElementById("loginName").value.trim() || "Sourav Sahoo";
  let email = document.getElementById("loginEmail").value.trim();

  if (!email) {
    alert("Please enter an email");
    return;
  }

  const appShell = document.getElementById("appShell");
  const loginPage = document.getElementById("loginPage");
  
  if (!appShell || !loginPage) {
    console.error("UI elements not found");
    alert("UI not loaded correctly, please refresh.");
    return;
  }

  // Set user info
  document.getElementById("userName").textContent = name;
  const initials = name
    .split(" ")
    .filter(Boolean)
    .map(word => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  document.getElementById("userAvatar").textContent = initials;
  document.getElementById("topAvatar").textContent = initials;

  // Hide login, show app - use both class and inline style for reliability
  loginPage.classList.add("hidden");
  loginPage.style.display = "none";
  
  appShell.classList.remove("hidden");
  appShell.style.display = "flex";

  // Make sure dashboard is shown
  showSection('dashboard');

  // Load data
  try {
    loadProjects();
  } catch (e) {
    console.error("Error loading projects:", e);
  }

  try {
    loadAlerts();
  } catch (e) {
    console.error("Error loading alerts:", e);
  }

  try {
    startAutoRefresh();
  } catch (e) {
    console.error("Error starting refresh:", e);
  }
}



function doLogout() {
  const appShell = document.getElementById("appShell");
  const loginPage = document.getElementById("loginPage");
  
  if (appShell) {
    appShell.classList.add("hidden");
    appShell.style.display = "none";
  }
  
  if (loginPage) {
    loginPage.classList.remove("hidden");
    loginPage.style.display = "grid";
  }

  document.getElementById("loginName").value = "";
  document.getElementById("loginEmail").value = "";

  const userName = document.getElementById("userName");
  const userAvatar = document.getElementById("userAvatar");
  const topAvatar = document.getElementById("topAvatar");

  if (userName) userName.textContent = "";
  if (userAvatar) userAvatar.textContent = "";
  if (topAvatar) topAvatar.textContent = "";

  projects = [];
  const mini = document.getElementById("miniGantt");
  if (mini) mini.innerHTML = "";

  const gantt = document.getElementById("ganttChart");
  if (gantt) gantt.innerHTML = "";

  const alertBox = document.getElementById("alertBox");
  if (alertBox) alertBox.innerHTML = "";

  const allAlerts = document.getElementById("allAlerts");
  if (allAlerts) allAlerts.innerHTML = "";

  if (refreshIntervalId) {
    clearInterval(refreshIntervalId);
    refreshIntervalId = null;
  }
}

// ================= NAVIGATION =================
function showSection(id) {
  document.querySelectorAll(".section").forEach(s => s.classList.add("hidden"));
  document.getElementById(id).classList.remove("hidden");

  document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
  const activeButton = Array.from(document.querySelectorAll(".nav-item")).find(btn => btn.textContent.toLowerCase().includes(id));
  if (activeButton) activeButton.classList.add("active");
}

// ================= GLOBAL =================
let projects = [];
let currentTimelineView = "ast"; // "ast", "april", or custom date
let customTimelineStart = null;
let customTimelineEnd = null;

// ================= LOAD PROJECTS =================
async function loadProjects() {
  try {
    const res = await fetch("http://localhost:5000/projects");
    projects = await res.json();

    renderDashboard();
    renderGantt(projects);
  } catch (err) {
    console.log("Backend not connected, using demo data");

    // fallback demo data - tasks with various durations
    projects = [
      { name: "Study Design", status: "On Track", start: "2026-04-01", end: "2026-04-08" },
      { name: "Blood Sample Analysis", status: "On Track", start: "2026-04-05", end: "2026-04-18" },
      { name: "Test Drug Analysis", status: "On Track", start: "2026-04-10", end: "2026-05-05" },
      { name: "Data Analysis", status: "Delayed", start: "2026-04-20", end: "2026-06-10" },
      { name: "Email", status: "At Risk", start: "2026-05-25", end: "2026-06-05" }
    ];

    renderDashboard();
    renderGantt(projects);
  }
}

// ================= DASHBOARD =================
function renderDashboard() {
  const mini = document.getElementById("miniGantt");
  if (!mini) return;
  
  mini.innerHTML = "";

  projects.forEach(p => {
    let color =
      p.status === "Delayed" ? "#ef4444" :
      p.status === "At Risk" ? "#f59e0b" : "#22c55e";

    mini.innerHTML += `
      <div class="bar" style="background:${color}">
        ${p.name}
      </div>
    `;
  });
}

// ================= GANTT =================
function renderGantt(projects) {
  // Render to both dashboard and full gantt charts
  const dashboardGantt = document.getElementById("dashboardGanttChart");
  const fullGantt = document.getElementById("ganttChart");
  
  const ganttElements = [];
  if (dashboardGantt) ganttElements.push(dashboardGantt);
  if (fullGantt) ganttElements.push(fullGantt);

  if (ganttElements.length === 0) {
    console.error("No Gantt chart elements found");
    return;
  }

  if (!projects || projects.length === 0) {
    ganttElements.forEach(gantt => {
      gantt.innerHTML = '<div class="empty-state">No projects to display</div>';
    });
    return;
  }

  const rowHeight = 55;
  const baselineOffset = 20;
  const dayWidth = 30;
  
  // Find min/max dates based on timeline view
  let minDate, maxDate;
  
  if (currentTimelineView === "ast") {
    // April to September
    minDate = new Date("2026-04-01");
    maxDate = new Date("2026-09-30");
  } else if (currentTimelineView === "april") {
    // Just April
    minDate = new Date("2026-04-01");
    maxDate = new Date("2026-04-30");
  } else if (currentTimelineView === "custom") {
    minDate = customTimelineStart;
    maxDate = customTimelineEnd;
  } else {
    minDate = new Date("2026-04-01");
    maxDate = new Date("2026-06-30");
  }
  
  projects.forEach(p => {
    const start = new Date(p.start);
    const end = new Date(p.end);
    if (start < minDate) minDate = start;
    if (end > maxDate) maxDate = end;
  });

  const totalDays = Math.ceil((maxDate - minDate) / (1000 * 60 * 60 * 24));
  const totalWidth = baselineOffset + (totalDays * dayWidth) + 50;

  // Generate timeline header
  const timelineHeader = document.getElementById("ganttTimelineHeader");
  if (timelineHeader) {
    timelineHeader.innerHTML = "";
    for (let i = 0; i < 12; i++) {
      const cellDate = new Date(minDate);
      cellDate.setDate(cellDate.getDate() + (i * 7));
      const monthStr = cellDate.toLocaleString('default', { month: 'short' });
      timelineHeader.innerHTML += `<div class="header-cell">${monthStr}</div>`;
    }
  }

  // Generate labels
  const labelsContainer = document.getElementById("ganttLabels");
  if (labelsContainer) {
    labelsContainer.innerHTML = "";
    projects.forEach(p => {
      labelsContainer.innerHTML += `<div class="gantt-label">${p.name}</div>`;
    });
  }

  // Render bars to each gantt element
  ganttElements.forEach(gantt => {
    gantt.innerHTML = "";
    gantt.style.minWidth = totalWidth + "px";

    projects.forEach((p, index) => {
      // Row background
      const rowHtml = `<div class="gantt-row" style="top:${index * rowHeight}px; height:${rowHeight}px;"></div>`;
      gantt.innerHTML += rowHtml;

      // Determine color class
      let statusClass = "status-track";
      if (p.status === "Delayed") statusClass = "status-delay";
      else if (p.status === "At Risk") statusClass = "status-risk";

      // Calculate bar position and width
      const startDate = new Date(p.start);
      const endDate = new Date(p.end);
      const offset = Math.max(((startDate - minDate) / (1000*60*60*24)) * dayWidth, baselineOffset);
      const width = Math.max(((endDate - startDate) / (1000*60*60*24)) * dayWidth, 40);

      // Bar HTML
      const barHtml = `
        <div class="bar ${statusClass}" style="top:${index * rowHeight + 10}px; left:${offset}px; width:${width}px;" title="${p.name}: ${p.start} to ${p.end}">
        </div>
      `;
      gantt.innerHTML += barHtml;
    });
  });

  console.log("Gantt rendered to " + ganttElements.length + " elements with " + projects.length + " projects");
}

// ================= TIMELINE CONTROLS =================
function switchTimeline(view) {
  // Update active button state
  document.querySelectorAll(".gantt-btn").forEach(btn => btn.classList.remove("active"));
  event.target.classList.add("active");
  
  currentTimelineView = view;
  customTimelineStart = null;
  customTimelineEnd = null;
  
  // Re-render with new view
  renderGantt(projects);
}

function openDatePicker() {
  const dateRange = prompt("Enter date range (format: YYYY-MM-DD to YYYY-MM-DD)\n\nExample: 2026-04-01 to 2026-06-30");
  
  if (dateRange) {
    const [start, end] = dateRange.split(" to ").map(d => d.trim());
    if (start && end) {
      customTimelineStart = new Date(start);
      customTimelineEnd = new Date(end);
      currentTimelineView = "custom";
      
      // Update active button
      document.querySelectorAll(".gantt-btn").forEach(btn => btn.classList.remove("active"));
      document.querySelector(".gantt-btn.calendar").classList.add("active");
      
      renderGantt(projects);
    }
  }
}


// ================= ADD PROJECT =================
function openProjectModal() {
  document.getElementById("projectModal").classList.remove("hidden");
}

function closeProjectModal() {
  document.getElementById("projectModal").classList.add("hidden");
}

async function addProject() {
  const name = document.getElementById("name").value;
  const status = document.getElementById("status").value;
  const start = document.getElementById("start").value;
  const end = document.getElementById("end").value;

  if (!name || !start || !end) {
    alert("Fill all fields");
    return;
  }

  try {
    await fetch("http://localhost:5000/projects", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ name, status, start, end })
    });

    document.getElementById("name").value = "";
    document.getElementById("status").value = "On Track";
    document.getElementById("start").value = "";
    document.getElementById("end").value = "";
    closeProjectModal();

    loadProjects();
  } catch (err) {
    alert("Backend not running");
  }
}

// ================= DELETE PROJECT =================
async function deleteProject(id) {
  if (!confirm("Delete this project?")) return;

  await fetch(`http://localhost:5000/projects/${id}`, {
    method: "DELETE"
  });

  loadProjects();
}

// ================= ALERTS =================
function loadAlerts() {
  const alerts = [
    { msg: "Sample integrity issue", type: "red" },
    { msg: "Temperature excursion detected", type: "orange" },
    { msg: "Milestone completed", type: "green" }
  ];

  const box1 = document.getElementById("alertBox");
  const box2 = document.getElementById("allAlerts");

  if (!box1) return;

  box1.innerHTML = "";
  if (box2) box2.innerHTML = "";

  alerts.forEach(a => {
    box1.innerHTML += `<div class="alert ${a.type}">${a.msg}</div>`;
    if (box2) {
      box2.innerHTML += `<div class="alert ${a.type}">${a.msg}</div>`;
    }
  });
}

// ================= CHAT =================
function sendMsg() {
  const input = document.getElementById("msgInput");
  const box = document.getElementById("chatBox");

  if (!input.value.trim()) return;

  box.innerHTML += `<div>🧑 ${input.value}</div>`;
  input.value = "";
}

// ================= AUTO REFRESH =================
let refreshIntervalId = null;
function startAutoRefresh() {
  if (refreshIntervalId) clearInterval(refreshIntervalId);
  refreshIntervalId = setInterval(loadProjects, 10000);
}

// ================= INIT =================
function initApp() {
  const loginPage = document.getElementById("loginPage");
  const appShell = document.getElementById("appShell");
  
  if (loginPage) {
    loginPage.classList.remove("hidden");
    loginPage.style.display = "grid";
  }
  
  if (appShell) {
    appShell.classList.add("hidden");
    appShell.style.display = "none";
  }
  
  console.log("App initialized - login page should be visible");
}

window.addEventListener("DOMContentLoaded", initApp);

