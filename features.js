/* Newer features. Load this AFTER supabase.js and BEFORE sync.js,
   so every action defined here is also saved by sync.js. */

// ---------- drop down lists ----------

// tasks of one project (what a person is allowed to see)
function taskOpts(pid, any) {
  const t = mine(D.tasks).filter((x) => x.project == pid && taskSeen(x));
  const list = t.map((x) => [x.id, x.title]);
  // site reports can also be about work that is not one of the listed tasks
  if (any) return [...list, ["general", "General (no specific task)"]];
  return list.length ? list : [["", "No tasks for this project yet"]];
}

// contractors that were added on the Contractors page
function contractorOpts() {
  const names = [
    ...new Set(
      D.g.cont
        .filter((c) => c.status != "Inactive")
        .map((c) => c.name)
        .filter(Boolean),
    ),
  ];
  return names.length
    ? names.map((n) => [n, n])
    : [["", "No contractors yet (add them under Contractors)"]];
}

// ---------- materials: condition + the stock log entry form ----------

const CONDITIONS = ["Brand new", "Used", "Refurbished", "Defective", "Damaged"];
const STOCK_IN = ["Delivery", "Stock in"];

A.mat = (_, v) => {
  if (!g("matEdit")) return;
  if (!v.item.trim() || !(+v.qty >= 0) || v.qty == "")
    return bad("Enter a material and a quantity.");
  if (!mine([{ project: v.project }]).length)
    return bad("Choose one of your projects.");
  D.materials.push({
    project: v.project,
    item: v.item.trim(),
    qty: +v.qty,
    unit: v.unit || "pcs",
    min: 50,
    condition: v.condition || "Brand new",
  });
  log("Material added", v.item);
  draw();
};

A.minfo = (_, v) => {
  if (!g("matEdit")) return;
  const r = D.materials[v.i];
  if (!r || !mine([r]).length || !(+v.min >= 0) || v.min == "")
    return bad("Choose a material and a reorder level.");
  r.min = +v.min;
  if (v.unit.trim()) r.unit = v.unit.trim();
  if (v.condition) r.condition = v.condition;
  log("Material updated", r.item);
  draw();
};

// a new stock log entry, made from the inventory list
A.mv = (_, v) => {
  if (!g("matEdit")) return;
  const r = D.materials[v.i],
    n = +v.qty,
    types = G.stock.tr[me.role] || [];
  if (!r || !mine([r]).length)
    return bad("Choose a material from the inventory list.");
  if (!types.includes(v.type)) return bad("Your role cannot file this type.");
  if (!Number.isInteger(n) || n < 1)
    return bad("Enter a whole number of 1 or more.");
  const incoming = STOCK_IN.includes(v.type);
  if (!incoming && n > r.qty)
    return bad(
      "Only " + r.qty + " " + r.unit + " on hand. You cannot take out more than that.",
    );
  r.qty += incoming ? n : -n;
  D.g.stock.unshift({
    id: ids(),
    project: r.project,
    type: v.type,
    item: r.item,
    qty: n,
    note: (v.note || "").trim(),
    by: me.role,
    status: "Recorded",
    at: new Date().toLocaleString(),
    ts: new Date().toISOString(),
    byName: me.name,
    byEmail: me.email,
  });
  log("Stock log: " + v.type, r.item + " " + (incoming ? "+" : "-") + n + " " + r.unit);
  draw();
};

VIEWS.materials = () => {
  const w = can2("matEdit"),
    inv = mine(D.materials).map((a) => [
      D.materials.indexOf(a),
      a.item + " (" + pn(a.project) + "), " + a.qty + " " + a.unit + " on hand",
    ]),
    rows = mine(D.materials)
      .filter(m)
      .map(
        (a) =>
          `<tr><td>${esc(a.item)}</td><td>${esc(pn(a.project))}</td><td>${a.condition ? T(a.condition) : "\u2014"}</td><td>${a.qty} ${esc(a.unit)}</td><td>${a.qty < a.min ? '<span class="tag bad">Reorder</span>' : '<span class="tag ok">OK</span>'}</td><td>${edBtn("materials", a)}</td></tr>`,
      );
  return (
    (w
      ? fm(
          "Add a material",
          [
            ["project", "Project", projOpts()],
            ["item", "Material"],
            ["qty", "Quantity", null, 'type="number" min="0"'],
            ["unit", "Unit"],
            ["condition", "Condition", CONDITIONS],
          ],
          "mat",
          "Add material",
        ) +
        fm(
          "New stock log entry",
          [
            ["i", "Material", inv],
            ["type", "Type", G.stock.tr[me.role] || []],
            ["qty", "Quantity", null, 'type="number" min="1" step="1" title="Quantity"'],
            ["note", "Notes (optional)"],
          ],
          "mv",
          "Save entry",
        ) +
        fm(
          "Update material information",
          [
            ["i", "Material", inv],
            ["min", "Reorder level", null, 'type="number" min="0" title="Reorder level"'],
            ["unit", "Unit"],
            ["condition", "Condition", [["", "Condition: keep current"], ...CONDITIONS]],
          ],
          "minfo",
          "Update",
        )
      : "") +
    tools() +
    tbl(["Material", "Project", "Condition", "On hand", "Stock", ""], rows)
  );
};

// ---------- equipment: the equipment log entry form ----------

A.eqe = (_, v) => {
  const types = G.eqlog.tr[me.role];
  if (!types) {
    log("Access denied", "equipment log");
    return draw();
  }
  const e = D.equipment.find((x) => x.name == v.item);
  if (!e || !mine([e]).length) return bad("Choose equipment from the inventory list.");
  if (!types.includes(v.type)) return bad("Your role cannot file this type.");
  if (!(v.note || "").trim()) return bad("Add notes about this entry.");
  D.g.eqlog.unshift({
    id: ids(),
    project: e.project,
    type: v.type,
    item: e.name,
    note: v.note.trim(),
    by: me.role,
    status: "Logged",
    at: new Date().toLocaleString(),
    ts: new Date().toISOString(),
    byName: me.name,
    byEmail: me.email,
  });
  log("Equipment log: " + v.type, e.name);
  draw();
};

const veq = VIEWS.equipment;
VIEWS.equipment = () => {
  const types = G.eqlog.tr[me.role];
  return (
    (types
      ? fm(
          "New equipment log entry",
          [
            ["item", "Equipment", mine(D.equipment).map((e) => e.name)],
            ["type", "Type", types],
            ["note", "Notes"],
          ],
          "eqe",
          "Save entry",
        )
      : "") + veq()
  );
};

// ---------- projects: add a task, and see each task's description ----------

let PT = { proj: "", task: "" };

function taskPanels() {
  const ps = projOpts();
  if (!ps.length) return "";
  if (!ps.some((p) => p[0] == PT.proj)) PT.proj = ps[0][0];
  const tasks = taskOpts(PT.proj).filter((o) => o[0]);
  if (!tasks.some((o) => o[0] == PT.task)) PT.task = tasks[0] ? tasks[0][0] : "";
  const t = D.tasks.find((x) => x.id == PT.task),
    opt = (o, cur) =>
      `<option value="${esc(o[0])}" ${o[0] == cur ? "selected" : ""}>${esc(o[1])}</option>`;
  const detail = t
    ? `<div class="ptp"><div><b>${esc(t.title)}</b> ${T(t.status)}</div><div class="note" style="margin:0">Assigned to ${esc(whoLabel(t.who))}${t.assigneeName ? " (" + esc(t.assigneeName) + ")" : ""}${t.byName ? " \u00b7 added by " + esc(t.byName) : ""}</div>${pb(t.pct)}<h4 class="annl">Description</h4><div class="annbody">${esc(t.desc || "No description was added for this task.")}</div></div>`
    : '<p class="note">No tasks for this project yet.</p>';
  return (
    (can2("taskNew")
      ? fm(
          "Add a task to a project",
          [
            ["project", "Project", ps],
            ["title", "Task title"],
            ["desc", "Description"],
            [
              "who",
              "Assign to",
              TASK_WHO,
            ],
            ["assignee", "Person (optional)", [["", "Everyone in that role"]]],
          ],
          "tsk",
          "Add task",
        )
      : "") +
    `<div class="panel" style="margin-bottom:1rem"><h3>Project tasks</h3><div class="tools"><select id="ptp" aria-label="Project">${ps.map((p) => opt(p, PT.proj)).join("")}</select><select id="ptt" aria-label="Task">${
      tasks.length
        ? tasks.map((o) => opt(o, PT.task)).join("")
        : "<option>No tasks yet</option>"
    }</select></div>${detail}</div>`
  );
}
const vpj = VIEWS.projects;
VIEWS.projects = () => (page == "projects" ? taskPanels() + vpj() : vpj());

// ---------- activity saved in Supabase (dashboard feed, audit log, user pages) ----------

let actOff = false; // true when the activity_log table is not installed yet
let actBusy = false;
let actSig = "";
let lastActLoad = 0;
const noTable = (e) => /not find|does not exist|schema cache/i.test(e.message || "");

function saveActivity(action, detail) {
  if (actOff || typeof sb === "undefined" || !sb || !me || !me.uid) return;
  sb.from("activity_log")
    .insert({
      user_email: me.email || "",
      user_name: me.name,
      role: me.role,
      action: String(action),
      detail: String(detail ?? ""),
    })
    .then(({ error }) => {
      if (error) {
        if (noTable(error)) actOff = true;
        return;
      }
      loadActivity(true);
    });
}

async function loadActivity(force) {
  if (actOff || actBusy || !me || !sb) return;
  if (!force && Date.now() - lastActLoad < 15000) return;
  lastActLoad = Date.now();
  actBusy = true;
  const { data, error } = await sb
    .from("activity_log")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(300);
  actBusy = false;
  if (error) {
    if (noTable(error)) actOff = true;
    return;
  }
  const sig = data.length + ":" + (data[0] ? data[0].id : 0);
  const changed = sig !== actSig;
  actSig = sig;
  ACT = data;
  if (changed && me && ["dash", "audit"].includes(page)) redraw();
}

VIEWS.audit = () => {
  const all = actRows(),
    names = [...new Set(all.map((r) => r[1]))].sort(),
    rows = all.filter((r) => {
      if (!r.join(" ").toLowerCase().includes(q.toLowerCase())) return false;
      if (FIL.type && r[1] != FIL.type) return false;
      const d = new Date(r[4] || r[0]);
      if (FIL.from && d < new Date(FIL.from + "T00:00:00")) return false;
      if (FIL.to && d > new Date(FIL.to + "T23:59:59.999")) return false;
      return true;
    });
  return (
    `<div class="tools"><input id="s" placeholder="Search" aria-label="Search" value="${esc(q)}">${pick("type", "User", names, FIL.type)}<label class="dl">From<input type="date" data-fl="from" value="${esc(FIL.from)}"></label><label class="dl">To<input type="date" data-fl="to" value="${esc(FIL.to)}"></label>${clearBtn()}</div>` +
    tbl(
      ["Date and time", "User", "Event", "Detail"],
      rows.map((l) => `<tr>${l.slice(0, 4).map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`),
    )
  );
};

// ---------- real accounts + "what is this user doing" ----------

let accLoadedAt = 0;
const TEAM_PAGES = ["users", "staff", "tasks", "projects", "dash", "assign", "docs"];

// Everyone this role is allowed to see, from the profiles table (filled automatically at
// sign up) joined with project_members. The database decides who sees whom.
async function loadAccounts(force) {
  if (!me || !sb) return;
  if (!force && Date.now() - accLoadedAt < 20000) return;
  accLoadedAt = Date.now();
  const [pr, pm] = await Promise.all([
    sb.from("profiles").select("*").order("created_at"),
    sb.from("project_members").select("*"),
  ]);
  if (!me || pr.error) return; // sql/users_projects_announcements.sql not run yet
  const members = pm.error ? [] : pm.data;
  const next = pr.data.map((u) => ({
    id: u.id,
    name: u.full_name || u.email,
    email: u.email,
    role: u.role || "",
    requested: u.requested_role || "",
    status: u.status,
    proj: members.filter((x) => x.user_id == u.id).map((x) => x.project_id),
    last: u.last_sign_in_at,
    joined: u.created_at,
  }));
  const changed = JSON.stringify(next) !== JSON.stringify(ACCOUNTS);
  ACCOUNTS = next;
  if (changed && me && TEAM_PAGES.includes(page)) redraw();
}

// approved people who work on projects (the admin and accountant see every project already)
const teamActive = () => (ACCOUNTS || []).filter((a) => a.status == "active" && a.role);
const teamOpts = (role) => {
  const list = teamActive().filter((a) => a.role == role).map((a) => [a.id, a.name]);
  return list.length ? list : [["", "No approved " + ROLES[role].toLowerCase() + "s yet"]];
};
// the admin and accountant work on every project, everyone else must be on the project
const onProject = (a, project) => GLOBAL.includes(a.role) || (a.proj || []).includes(project);
const teamMember = (id, project, role) =>
  teamActive().find((a) => a.id == id && a.role == role && onProject(a, project)) || null;
const assigneeOpts = (project, role) =>
  role == "all"
    ? [["", "Everyone on the project"]]
    : [
        ["", "Everyone in that role"],
        ...teamActive()
          .filter((a) => a.role == role && onProject(a, project))
          .map((a) => [a.id, a.name]),
      ];

// ---------- assign people to projects (saved in project_members) ----------
const personById = (id) => teamActive().find((a) => a.id == id);
async function changeAccess(v, add) {
  const u = personById(v.user);
  if (!u || GLOBAL.includes(u.role)) return bad("Choose an approved team member.");
  if (!D.projects.some((p) => p.id == v.project)) return bad("Choose a project.");
  const on = (u.proj || []).includes(v.project);
  if (add && on) return bad(u.name + " is already on " + pn(v.project) + ".");
  if (!add && !on) return bad(u.name + " is not on " + pn(v.project) + ".");
  const { error } = await sb.rpc(add ? "assign_to_project" : "remove_from_project", {
    p_project: v.project,
    p_user: u.id,
  });
  if (error) return bad(error.message);
  log(add ? "Project access granted" : "Project access removed", u.name + (add ? " to " : " from ") + pn(v.project));
  await loadAccounts(true);
  redraw();
}
A.grant = async (_, v) => {
  if (g("userMgmt")) await changeAccess(v, true);
};
A.revoke = async (_, v) => {
  if (g("userMgmt")) await changeAccess(v, false);
};
A.pmgr = async (_, v) => {
  if (!g("assignPM")) return;
  const u = personById(v.user);
  if (!u || u.role != "pm") return bad("Choose a project and a manager.");
  await changeAccess(v, true);
};

// ---------- announcements: delete ----------
A.adel = async (id) => {
  const r = D.g.ann.find((x) => x.id == id);
  if (!r || !r._n || !canDelAnn(r)) {
    log("Access denied", "delete announcement");
    return draw();
  }
  if (!confirm('Delete the announcement "' + (r.subject || "Announcement") + '"? This cannot be undone.')) return;
  const { data, error } = await sb.from("records").delete().eq("n", r._n).select("n");
  if (error || !data.length)
    return toast("Not deleted: " + (error?.message || "you can only delete announcements you posted."), true);
  D.g.ann.splice(D.g.ann.indexOf(r), 1);
  log("Announcement deleted", r.subject || "");
  closeDM();
  if (typeof refreshRecords == "function") await refreshRecords(true);
  else draw();
};

const MODS = () => [
  ["materials", "Materials", D.materials],
  ["equipment", "Equipment", D.equipment],
  ["expenses", "Expenses", D.expenses],
  ["purch", "Purchase requests", D.purch],
  ["incidents", "Incidents", D.incidents],
  ["tasks", "Tasks", D.tasks],
  ...Object.keys(G).map((k) => [k, G[k].t, D.g[k]]),
];
const recTitle = (r) =>
  trunc(r.title || r.subject || r.item || r.desc || r.name || r.msg || r.note || r.id || "", 70);

async function openUser(id) {
  const a = accRows().find((x) => x.id == id);
  if (!a) return;
  showDM(dmHead(a.name) + '<p class="note">Loading activity...</p>');

  let acts = [],
    noLog = false;
  if (sb && a.email) {
    const r = await sb
      .from("activity_log")
      .select("*")
      .eq("user_email", a.email)
      .order("created_at", { ascending: false })
      .limit(300);
    if (r.error) noLog = true;
    else acts = r.data;
  }

  // everything this person created in the system
  const made = [];
  MODS().forEach(([k, label, list]) =>
    list.forEach((r) => {
      if ((a.email && r.byEmail == a.email) || (!r.byEmail && r.byName && r.byName == a.name))
        made.push({ label, r });
    }),
  );
  made.sort((x, y) => +new Date(y.r.ts || 0) - +new Date(x.r.ts || 0));

  const counts = {};
  acts.forEach((x) => (counts[x.action] = (counts[x.action] || 0) + 1));
  const madeBy = {};
  made.forEach((x) => (madeBy[x.label] = (madeBy[x.label] || 0) + 1));
  const openTasks = openTasksOf(a);
  const when2 = (v) => (v ? new Date(v).toLocaleString() : "\u2014");
  const list = (items) =>
    items.length
      ? `<ul class="ut">${items.join("")}</ul>`
      : '<p class="note">Nothing yet.</p>';

  if (!$("dm").classList.contains("on")) return; // closed while loading
  showDM(
    dmHead(a.name) +
      `<div class="note" style="margin:0">${esc(ROLES[a.role] || a.role)}${a.email ? " \u00b7 " + esc(a.email) : ""}</div>` +
      `<div class="ukpi"><div><b>${acts.length}</b><span>Actions logged</span></div><div><b>${made.length}</b><span>Records created</span></div><div><b>${openTasks.length}</b><span>Open tasks</span></div><div><b>${(a.proj || []).length || (GLOBAL.includes(a.role) ? "All" : 0)}</b><span>Projects</span></div></div>` +
      `<dl><dt>Last sign-in</dt><dd>${esc(when2(a.last))}</dd><dt>Last action</dt><dd>${esc(acts[0] ? when2(acts[0].created_at) + " \u2013 " + acts[0].action : "\u2014")}</dd>${a.joined ? `<dt>Account created</dt><dd>${esc(when2(a.joined))}</dd>` : ""}</dl>` +
      (noLog
        ? '<p class="note">Activity history is not set up yet. Run sql/updates.sql in Supabase.</p>'
        : `<h4 class="sec2">What they do most</h4>${list(
            Object.entries(counts)
              .sort((x, y) => y[1] - x[1])
              .slice(0, 8)
              .map((x) => `<li><span>${esc(x[0])}</span><small>${x[1]} time${x[1] == 1 ? "" : "s"}</small></li>`),
          )}<h4 class="sec2">Recent activity</h4>${list(
            acts
              .slice(0, 25)
              .map(
                (x) =>
                  `<li><span><b>${esc(x.action)}</b> ${esc(x.detail || "")}</span><small>${esc(when2(x.created_at))}</small></li>`,
              ),
          )}`) +
      `<h4 class="sec2">Records they created${Object.keys(madeBy).length ? " (" + Object.entries(madeBy).map((x) => esc(x[0]) + " " + x[1]).join(", ") + ")" : ""}</h4>${list(
        made
          .slice(0, 25)
          .map(
            (x) =>
              `<li><span><b>${esc(x.label)}</b> ${esc(recTitle(x.r))}</span><small>${esc(when(x.r))}</small></li>`,
          ),
      )}` +
      (a.proj && a.proj.length
        ? `<h4 class="sec2">Projects</h4><p>${a.proj.map((p) => esc(pn(p))).join(", ")}</p>`
        : "") +
      (openTasks.length
        ? `<h4 class="sec2">Open tasks</h4>${list(
            openTasks.slice(0, 15).map((t) => `<li><span>${esc(t.title)} <span class="note">${esc(pn(t.project))}</span></span><small>${t.pct}%</small></li>`),
          )}`
        : ""),
  );
}

// ---------- change password: emailed code + never reuse an old password ----------

const strongPw = (n) =>
  n.length >= 12 && /[a-z]/.test(n) && /[A-Z]/.test(n) && /\d/.test(n) && /[^A-Za-z0-9]/.test(n);

A.pwd = async (_, v) => {
  const n = v.n1;
  if (!strongPw(n))
    return bad(
      "New password needs 12 or more characters with upper and lower case letters, a number and a symbol.",
    );
  if (n !== v.n2) return bad("The new passwords do not match.");
  // 1. the current password
  const check = await sb.auth.signInWithPassword({ email: me.email, password: v.cur });
  if (check.error) return bad("Your current password is incorrect.");
  // 2. never a password this account has used before
  const used = await sb.rpc("password_was_used", { new_password: n });
  if (used.error)
    return bad("Could not check your old passwords. Run sql/updates.sql in Supabase. (" + used.error.message + ")");
  if (used.data) return bad("You have used that password before. Choose a new one.");
  // 3. a code sent to the account's email
  const sent = await sb.auth.signInWithOtp({
    email: me.email,
    options: { shouldCreateUser: false },
  });
  if (sent.error) return bad(sent.error.message);
  PW = { n };
  draw();
};

A.pwdv = async (_, v) => {
  if (!PW) return;
  const code = (v.code || "").trim();
  if (!code) return bad("Enter the code from your email.");
  const ok = await sb.auth.verifyOtp({ email: me.email, token: code, type: "email" });
  if (ok.error) return bad("That code is wrong or expired.");
  const { error } = await sb.auth.updateUser({ password: PW.n });
  if (error) return bad(error.message);
  PW = null;
  log("Password changed", "");
  draw();
  toast("Password changed.");
};

A.pwdx = () => {
  PW = null;
  draw();
};

// ---------- wiring after every draw ----------

const drawBeforeFeatures = draw;
draw = function () {
  drawBeforeFeatures();
  if (!me) return;

  // a refresh brings you back to the same page
  try {
    localStorage.setItem("bt_page_" + me.uid, page);
  } catch (err) {
    // storage blocked, a refresh opens the dashboard
  }

  // filters (redraw keeps whatever is typed in the forms)
  document.querySelectorAll("#view [data-fl]").forEach(
    (el) =>
      (el.onchange = () => {
        FIL[el.dataset.fl] = el.value;
        redraw();
      }),
  );
  const clr = $("fclr");
  if (clr)
    clr.onclick = () => {
      q = f = "";
      resetFil();
      redraw();
    };

  // Task drop down that follows the Project drop down
  document.querySelectorAll("#view .fm select[name=project]").forEach((ps) => {
    const tk = ps.closest(".fm").querySelector("select[name=task]");
    if (!tk) return;
    const fill = () => {
      const cur = tk.value;
      const any = !!ps.closest(".fm").querySelector('[data-a="gn:sitereports:"]');
      tk.innerHTML = taskOpts(ps.value, any)
        .map((o) => `<option value="${esc(o[0])}">${esc(o[1])}</option>`)
        .join("");
      if ([...tk.options].some((o) => o.value == cur)) tk.value = cur;
    };
    ps.addEventListener("change", fill);
    fill();
  });

  // Person drop down on the task forms follows the Project and Assign to pickers
  document.querySelectorAll("#view .fm select[name=assignee]").forEach((as) => {
    const form = as.closest(".fm"),
      ps = form.querySelector("select[name=project]"),
      who = form.querySelector("select[name=who]");
    if (!ps || !who) return;
    const fill = () => {
      const cur = as.value;
      as.innerHTML = assigneeOpts(ps.value, who.value)
        .map((o) => `<option value="${esc(o[0])}">${esc(o[1])}</option>`)
        .join("");
      if ([...as.options].some((o) => o.value == cur)) as.value = cur;
    };
    ps.addEventListener("change", fill);
    who.addEventListener("change", fill);
    fill();
  });

  // the project and task pickers on the Projects page
  const pp = $("ptp"),
    pt = $("ptt");
  if (pp)
    pp.onchange = () => {
      PT.proj = pp.value;
      PT.task = "";
      redraw();
    };
  if (pt)
    pt.onchange = () => {
      PT.task = pt.value;
      redraw();
    };

  if (["dash", "audit"].includes(page)) loadActivity();
  if (TEAM_PAGES.includes(page)) loadAccounts();
};

setInterval(() => {
  if (me && ["dash", "audit"].includes(page)) loadActivity();
  if (me && TEAM_PAGES.includes(page)) loadAccounts();
}, 20000);

$("loy").addEventListener("click", () => {
  ACT = null;
  ACCOUNTS = null;
  PW = null;
  actSig = "";
  lastActLoad = 0;
  accLoadedAt = 0;
  waiting = [];
  lastWaitLoad = 0;
});


// ---------- ledger: a read-only log built from Expenses and Billing ----------
const vledger = VIEWS.ledger;
VIEWS.ledger = () => {
  const inc = settledSum("Income"),
    out = settledSum("Expenditure"),
    open = D.g.ledger.filter((x) => !SETTLED.includes(x.status) && x.status != "Rejected").length;
  return (
    `<div class="kpis"><div class="kpi"><span>Income (approved or paid)</span><strong>${peso(inc)}</strong></div><div class="kpi"><span>Expenditure (approved or paid)</span><strong>${peso(out)}</strong></div><div class="kpi"><span>Balance</span><strong>${peso(inc - out)}</strong></div><div class="kpi"><span>Waiting for approval or payment</span><strong>${open}</strong></div></div>` +
    vledger()
  );
};


const PPL = {};
const PPL_AT = {};

async function loadPeople(pid, force) {
  if (!pid || !sb || !me) return;
  if (!force && PPL_AT[pid] && Date.now() - PPL_AT[pid] < 30000) return;
  PPL_AT[pid] = Date.now();
  const { data, error } = await sb.rpc("project_people", { p_project: pid });
  PPL[pid] = error
    ? null
    : data.map((u) => ({ id: u.id, name: u.full_name || "Unnamed", role: u.role }));
}

const peopleOf = (pid) =>
  PPL[pid] ||
  teamActive()
    .filter((a) => (a.proj || []).includes(pid) || a.role == "acc")
    .map((a) => ({ id: a.id, name: a.name, role: a.role }));

const personOpt = (u) => [u.id, u.name + " (" + ROLES[u.role] + ")"];

function memberOpts(pid, mode) {
  const list = peopleOf(pid).filter(
    (u) => u.role != "admin" && (mode != "viewer" || u.id != me.uid),
  );
  if (mode == "viewer")
    return [["", "Everyone with access to the project"], ...list.map(personOpt)];
  return list.length
    ? list.map(personOpt)
    : [["", "No one is assigned to this project yet"]];
}

const CONFIRM = ["exp", "pur", "tsk", "inc", "mat", "mv", "eqe", "ereg", "pnew", "gn", "grant", "pmgr"];

document.body.insertAdjacentHTML(
  "beforeend",
  '<div id="cf" role="alertdialog" aria-modal="true" aria-labelledby="cft" aria-describedby="cfd"><div class="box"><h3 id="cft"></h3><p id="cfd" class="note"></p><dl id="cfl"></dl><div class="cfb"><button class="btn alt" id="cfn" type="button"></button><button class="btn" id="cfy" type="button"></button></div></div></div>',
);

let cfDone = null;

function confirmBox({ title, intro, items, yes, no }) {
  return new Promise((resolve) => {
    $("cft").textContent = title;
    $("cfd").textContent = intro || "";
    $("cfl").innerHTML = (items || [])
      .map((x) => `<dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd>`)
      .join("");
    $("cfy").textContent = yes || "Confirm";
    $("cfn").textContent = no || "Go back";
    const done = (value) => {
      $("cf").classList.remove("on");
      cfDone = null;
      resolve(value);
    };
    cfDone = done;
    $("cfy").onclick = () => done(true);
    $("cfn").onclick = () => done(false);
    $("cf").classList.add("on");
    $("cfy").focus();
  });
}

$("cf").addEventListener("click", (e) => {
  if (e.target == $("cf") && cfDone) cfDone(false);
});

document.addEventListener(
  "keydown",
  (e) => {
    if (!cfDone) return;
    if (e.key == "Escape") {
      e.preventDefault();
      e.stopPropagation();
      cfDone(false);
    } else if (e.key == "Tab") {
      const a = [$("cfn"), $("cfy")],
        i = a.indexOf(document.activeElement);
      e.preventDefault();
      a[(i + (e.shiftKey ? -1 : 1) + 2) % 2].focus();
    }
  },
  true,
);

function formItems(form) {
  return [...form.querySelectorAll("[name]")]
    .map((x) => {
      const label = x.getAttribute("aria-label") || x.placeholder || x.name;
      let val;
      if (x.tagName == "SELECT")
        val = x.selectedOptions[0] ? x.selectedOptions[0].textContent : "";
      else if (x.type == "file") val = x.files[0] ? x.files[0].name : "";
      else val = x.value.trim();
      return [label, val];
    })
    .filter((x) => x[1]);
}

const askConfirm = (form, button) =>
  confirmBox({
    title: "Confirm: " + ((form.querySelector("h3") || {}).textContent || "new entry").trim(),
    intro: "Check the details below. Nothing is saved until you confirm.",
    items: formItems(form),
    yes: button.textContent.trim(),
    no: "Go back",
  });

const EDIT = {
  materials: {
    plain: true,
    label: "material",
    roles: ["wh"],
    fields: [
      ["item", "Material", "text"],
      ["unit", "Unit", "text"],
      ["min", "Reorder level", "num0"],
      ["condition", "Condition", CONDITIONS],
    ],
  },
  equipment: {
    plain: true,
    label: "equipment",
    roles: ["eq"],
    fields: [
      ["name", "Equipment name", "text"],
      ["due", "Next date", "text"],
    ],
  },
  expenses: {
    plain: true,
    label: "expense",
    roles: ["acc"],
    fields: [
      ["desc", "Description", "text"],
      ["amount", "Amount (PHP)", "num"],
    ],
  },
  purch: {
    plain: true,
    label: "purchase request",
    roles: ["acc"],
    fields: [
      ["item", "Material", "text"],
      ["qty", "Quantity", "num"],
    ],
  },
  incidents: {
    plain: true,
    label: "incident report",
    roles: ["safety"],
    fields: [
      ["level", "Severity", ["Low", "Medium", "High", "Critical"]],
      ["desc", "What happened", "text"],
    ],
  },
  tasks: {
    plain: true,
    label: "task",
    roles: ["pm"],
    fields: [
      ["title", "Task title", "text"],
      ["desc", "Description", "text"],
    ],
  },
  sched: {
    label: "milestone",
    roles: ["pm"],
    fields: [
      ["title", "Milestone", "text"],
      ["start", "Start date", "date"],
      ["end", "End date", "date"],
    ],
  },
  bill: {
    label: "bill",
    roles: ["acc"],
    fields: [
      ["desc", "Description", "text"],
      ["amount", "Amount (PHP)", "num"],
    ],
  },
  safety: {
    label: "safety log entry",
    roles: ["safety"],
    fields: [["note", "Details", "text"]],
  },
  assign: {
    label: "assignment",
    roles: ["pm"],
    fields: [
      ["task", "Task", "K"],
      ["contractor", "Assigned to", "U"],
      ["scope", "Scope of work", "text"],
    ],
  },
  ann: {
    label: "announcement",
    roles: ["pm"],
    fields: [
      ["subject", "Subject", "text"],
      ["msg", "Description", "text"],
    ],
  },
  cont: {
    label: "contractor",
    roles: [],
    fields: [
      ["name", "Contractor name", "text"],
      ["trade", "Trade", "text"],
      ["contact", "Contact", "text"],
    ],
  },
  docs: {
    label: "document",
    roles: [],
    fields: [["viewer", "Who can see it", "V"]],
  },
};

const canEdit = (k, r) => {
  const s = EDIT[k];
  if (!s || !me || !r || !r._n) return false;
  if (me.role == "admin") return true;
  if (k == "docs") return !!r.byEmail && r.byEmail == me.email;
  if (k == "ann") return me.role == "pm" && !!r.byEmail && r.byEmail == me.email;
  return s.roles.includes(me.role) && mine([r]).length > 0;
};

const edBtn = (k, r) => (canEdit(k, r) ? btn("edt:" + k + "|" + r._n, "Edit") : "");

const recOf = (k, n) => (EDIT[k].plain ? D[k] : D.g[k]).find((x) => x._n == n);

const asPairs = (opts) => opts.map((o) => (Array.isArray(o) ? o : [o, o]));

const isPicker = (kind) => Array.isArray(kind) || ["K", "U", "V"].includes(kind);

function editOpts(k, r, kind) {
  if (kind == "K") return asPairs(taskOpts(r.project));
  if (kind == "U") return asPairs(memberOpts(r.project, "assign"));
  if (kind == "V") return asPairs(memberOpts(r.project, "viewer"));
  return asPairs(kind);
}

const editCur = (r, name) =>
  name == "contractor" ? r.assignee || "" : name == "viewer" ? r.viewer || "" : r[name] ?? "";

function fieldHtml(k, r, f) {
  const [name, label, kind] = f,
    cur = editCur(r, name);
  let input;
  if (isPicker(kind)) {
    const opts = editOpts(k, r, kind),
      has = opts.some((o) => String(o[0]) == String(cur) && o[0] !== ""),
      keep = kind != "V" && !has,
      shownCur = name == "contractor" ? r.contractor : r[name],
      list = keep
        ? [["", "Keep current" + (shownCur ? ": " + shownCur : "")], ...opts.filter((o) => o[0] !== "")]
        : opts;
    input = `<select data-ef="${name}">${list
      .map(
        (o) =>
          `<option value="${esc(o[0])}" ${String(o[0]) == String(keep ? "" : cur) ? "selected" : ""}>${esc(o[1])}</option>`,
      )
      .join("")}</select>`;
  } else if (AREA.includes(name))
    input = `<textarea data-ef="${name}" class="big" rows="5">${esc(cur)}</textarea>`;
  else {
    const type = kind == "date" ? "date" : kind == "num" || kind == "num0" ? "number" : "text",
      extra = kind == "num" ? ' min="1" step="any"' : kind == "num0" ? ' min="0" step="any"' : "";
    input = `<input data-ef="${name}" type="${type}"${extra} value="${esc(cur)}">`;
  }
  return `<label class="ef">${esc(label)}${input}</label>`;
}

function openEdit(k, r) {
  const s = EDIT[k];
  showDM(
    dmHead("Edit " + s.label) +
      `<div class="emf">${s.fields.map((f) => fieldHtml(k, r, f)).join("")}<div class="err" id="eme"></div><div class="dact"><button class="btn" id="ems" type="button">Save changes</button><button class="btn alt" id="emc" type="button">Cancel</button></div></div>`,
  );
  $("emc").onclick = closeDM;
  $("ems").onclick = () => saveEdit(k, r);
  if (s.fields.some((f) => ["U", "V"].includes(f[2])))
    loadPeople(r.project).then(() => {
      s.fields.forEach((f) => {
        if (!["U", "V"].includes(f[2])) return;
        const el = $("dm").querySelector(`[data-ef="${f[0]}"]`);
        if (!el) return;
        const cur = el.value;
        const opts = editOpts(k, r, f[2]),
          now = editCur(r, f[0]),
          has = opts.some((o) => String(o[0]) == String(now) && o[0] !== ""),
          keep = f[2] != "V" && !has,
          list = keep
            ? [["", "Keep current" + (r.contractor ? ": " + r.contractor : "")], ...opts.filter((o) => o[0] !== "")]
            : opts;
        el.innerHTML = list
          .map((o) => `<option value="${esc(o[0])}">${esc(o[1])}</option>`)
          .join("");
        el.value = list.some((o) => o[0] == cur) ? cur : keep ? "" : now;
      });
    });
}

function readEdit(k, r) {
  const s = EDIT[k],
    box = $("dm").querySelector(".emf"),
    patch = {},
    diff = [],
    note = (label, from, to) => diff.push({ label, from: from === "" || from == null ? "empty" : String(from), to: to === "" || to == null ? "empty" : String(to) });
  for (const [name, label, kind] of s.fields) {
    const el = box.querySelector(`[data-ef="${name}"]`),
      raw = el.value;
    if (isPicker(kind)) {
      if (raw === "" && kind != "V") continue;
      const opts = editOpts(k, r, kind),
        hit = opts.find((o) => String(o[0]) == raw);
      if (!hit) return { error: "Choose a value for " + label.toLowerCase() + " from the list." };
      if (kind == "U") {
        if (raw != r.assignee) {
          patch.contractor = hit[1];
          patch.assignee = raw;
          note(label, r.contractor, hit[1]);
        }
      } else if (kind == "V") {
        if (raw != (r.viewer || "")) {
          patch.viewer = raw || undefined;
          patch.viewerName = raw ? peopleOf(r.project).find((u) => u.id == raw)?.name : undefined;
          note(label, r.viewerName || "Everyone with access to the project", raw ? hit[1] : "Everyone with access to the project");
        }
      } else if (raw != String(r[name] ?? "")) {
        patch[name] = raw;
        note(label, kind == "K" ? tn(r[name]) : r[name], hit[1]);
      }
      continue;
    }
    if (kind == "num" || kind == "num0") {
      const n = +raw;
      if (raw.trim() === "" || isNaN(n) || (kind == "num" ? !(n > 0) : n < 0))
        return { error: label + (kind == "num" ? " must be above zero." : " must be zero or more.") };
      if (n != r[name]) {
        patch[name] = n;
        note(label, r[name], n);
      }
      continue;
    }
    const val = raw.trim();
    if (!val) return { error: "Fill in: " + label + "." };
    if (val != String(r[name] ?? "")) {
      patch[name] = val;
      note(label, r[name], val);
    }
  }
  if (k == "sched") {
    const st = patch.start ?? r.start,
      en = patch.end ?? r.end;
    if (en < st) return { error: "The end date cannot be before the start date." };
  }
  if (k == "equipment" && patch.name && D.equipment.some((e) => e !== r && e.name == patch.name))
    return { error: "Equipment with that name already exists." };
  return { patch, diff };
}

async function saveEdit(k, r) {
  const res = readEdit(k, r);
  if (res.error) {
    $("eme").textContent = res.error;
    return;
  }
  if (!res.diff.length) {
    closeDM();
    toast("Nothing was changed.");
    return;
  }
  const ok = await confirmBox({
    title: "Confirm: save changes",
    intro: "These changes will be saved to this " + EDIT[k].label + ".",
    items: res.diff.map((d) => [d.label, d.from + " \u2192 " + d.to]),
    yes: "Save changes",
    no: "Go back",
  });
  if (ok) A.edtsave(k + "|" + r._n, res.patch);
}

A.edt = (arg) => {
  const [k, n] = arg.split("|"),
    r = EDIT[k] && recOf(k, +n);
  if (!r || !canEdit(k, r)) {
    log("Access denied", "edit " + k);
    return draw();
  }
  openEdit(k, r);
};

A.edtsave = (arg, patch) => {
  const [k, n] = arg.split("|"),
    r = EDIT[k] && recOf(k, +n);
  if (!r || !canEdit(k, r)) {
    log("Access denied", "edit " + k);
    closeDM();
    return draw();
  }
  Object.entries(patch).forEach(([key, v]) => {
    if (v === undefined) delete r[key];
    else r[key] = v;
  });
  r.editedAt = new Date().toISOString();
  r.editedBy = me.name;
  log("Updated " + EDIT[k].label, recTitle(r));
  closeDM();
  draw();
};

const JSZIP = "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";
let backupBusy = false;

const strip = (o) =>
  Object.fromEntries(
    Object.entries(o).filter(([key, v]) => !key.startsWith("_") && key != "blob" && v !== undefined),
  );

const seenRows = (k) => {
  const c = G[k],
    hp = c.f.some((f) => f[2] == "P");
  return D.g[k].filter(
    (r) =>
      (!hp || mine([r]).length) &&
      (!c.own || !c.own.includes(me.role) || r.by == me.role) &&
      (!c.vis || c.vis(r)),
  );
};

function backupSets(archive) {
  const out = [],
    add = (key, label, rows) => out.push({ key, label, rows: rows.map(strip) });
  if (can("projects"))
    add(
      "projects",
      "Projects",
      mine(D.projects).map((p) => (me.role == "con" ? { ...p, budget: undefined } : p)),
    );
  if (can("tasks")) add("tasks", "Tasks", mine(D.tasks).filter(taskSeen));
  if (can("materials")) add("materials", "Materials", mine(D.materials));
  if (can("purchases")) add("purchases", "Purchase requests", mine(D.purch));
  if (can("equipment")) add("equipment", "Equipment", mine(D.equipment));
  if (can("expenses")) add("expenses", "Expenses", mine(D.expenses));
  if (can("incidents")) add("incidents", "Incidents", mine(D.incidents));
  Object.keys(G)
    .filter(can)
    .forEach((k) =>
      add(
        k,
        G[k].t,
        k == "docs" ? seenRows(k).map((r) => ({ ...r, archiveFile: archive[r.id] || "" })) : seenRows(k),
      ),
    );
  return out;
}

function backupPeople() {
  if (can("users"))
    return accRows().map((a) => ({
      name: a.name,
      email: a.email,
      role: ROLES[a.role] || a.role || "",
      status: statusLabel(a),
      projects: GLOBAL.includes(a.role) ? "All" : (a.proj || []).map(pn).join(", "),
    }));
  if (can("staff")) {
    const mail = ["admin", "pm"].includes(me.role);
    return (ACCOUNTS || [])
      .filter((u) => u.status == "active" && u.role && u.role != "admin")
      .map((u) => ({
        name: u.name,
        ...(mail ? { email: u.email } : {}),
        role: ROLES[u.role],
        projects: GLOBAL.includes(u.role) ? "All" : (u.proj || []).map(pn).join(", "),
      }));
  }
  return [{ name: me.name, email: me.email, role: ROLES[me.role] }];
}

const backupActivity = () =>
  actRows()
    .filter((x) => me.role == "admin" || x[1] == me.name)
    .map((x) => ({ time: x[0], user: x[1], event: x[2], detail: x[3] }));

const flatRows = (rows) =>
  rows.map((r) =>
    Object.fromEntries(
      Object.entries(r).map(([key, v]) => [
        key,
        key == "project" ? pn(v) : v !== null && typeof v == "object" ? JSON.stringify(v) : v,
      ]),
    ),
  );

function buildWorkbook(sets, people, activity) {
  const wb = XLSX.utils.book_new(),
    used = new Set(),
    name = (label) => {
      const base = label.replace(/[\\\/?*\[\]:]/g, " ").trim().slice(0, 28) || "Sheet";
      let n = base,
        i = 2;
      while (used.has(n.toLowerCase())) n = base + " " + i++;
      used.add(n.toLowerCase());
      return n;
    };
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ["BuildTrack backup"],
      ["Saved by", me.name],
      ["Role", ROLES[me.role]],
      ["Date", new Date().toLocaleString()],
    ]),
    name("Info"),
  );
  [...sets.map((s) => [s.label, s.rows]), ["People", people], ["Activity", activity]].forEach(
    ([label, rows]) => {
      if (rows.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(flatRows(rows)), name(label));
    },
  );
  return wb;
}

async function startBackup() {
  if (!me || backupBusy) return;
  const first = backupSets({}),
    docCount = can("docs") ? seenRows("docs").filter((r) => r.blob || r.path).length : 0,
    ok = await confirmBox({
      title: "Download a backup?",
      intro:
        "This saves everything you can see in BuildTrack right now as one ZIP file: a data file, an Excel workbook and the documents you can open.",
      items: [
        ...first.filter((s) => s.rows.length).map((s) => [s.label, s.rows.length + (s.rows.length == 1 ? " record" : " records")]),
        ["Document files", docCount + (docCount == 1 ? " file" : " files")],
      ],
      yes: "Download backup",
      no: "Cancel",
    });
  if (!ok) return;
  backupBusy = true;
  const btnEl = $("bk");
  if (btnEl) btnEl.disabled = true;
  try {
    toast("Preparing your backup...");
    await Promise.all(
      [refreshRecords(true), loadAccounts(true), loadActivity(true)].map((p) => Promise.resolve(p).catch(() => 0)),
    );
    await lib(JSZIP, () => window.JSZip);
    const zip = new JSZip(),
      archive = {},
      missing = [],
      docs = can("docs") ? seenRows("docs").filter((r) => r.blob || r.path) : [];
    let done = 0;
    for (const r of docs) {
      const info = fileInfo(r);
      try {
        const b = await fileBlob(r);
        if (b) {
          const path = "documents/" + r.id + "-" + info.name.replace(/[^\w.\-]+/g, "_");
          zip.file(path, b);
          archive[r.id] = path;
        } else missing.push(info.name);
      } catch (e) {
        missing.push(info.name);
      }
      done++;
      if (done % 5 == 0) toast("Added " + done + " of " + docs.length + " documents...");
    }
    const sets = backupSets(archive),
      people = backupPeople(),
      activity = backupActivity(),
      data = {
        app: "BuildTrack",
        savedAt: new Date().toISOString(),
        savedBy: { name: me.name, email: me.email, role: ROLES[me.role] },
        documentsNotIncluded: missing,
        ...Object.fromEntries(sets.map((s) => [s.key, s.rows])),
        people,
        activity,
      };
    zip.file("backup.json", JSON.stringify(data, null, 2));
    try {
      await lib(XL, () => window.XLSX);
      zip.file("backup.xlsx", XLSX.write(buildWorkbook(sets, people, activity), { bookType: "xlsx", type: "array" }));
    } catch (e) {
      missing.push("backup.xlsx (the Excel library could not be loaded)");
    }
    const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE" }),
      dl = window.claude ? await claude.use("downloads") : browserDownload;
    if (!dl) return toast("Downloads are not available in this view.", true);
    await dl.save({
      filename: "BuildTrack-backup-" + new Date().toISOString().slice(0, 10) + ".zip",
      data: await blob.arrayBuffer(),
    });
    log("Backup downloaded", sets.reduce((n, s) => n + s.rows.length, 0) + " records, " + Object.keys(archive).length + " documents");
    draw();
    if (missing.length) toast("Backup saved. Not included: " + missing.join(", "), true);
  } catch (e) {
    if (!e || e.code != "declined") toast("The backup could not be created.", true);
  } finally {
    backupBusy = false;
    if ($("bk")) $("bk").disabled = false;
  }
}

const drawBeforeBackup = draw;
draw = function () {
  drawBeforeBackup();
  if (!me) return;
  if (!$("bk")) {
    $("out").insertAdjacentHTML(
      "beforebegin",
      '<button class="btn alt" id="bk" type="button" title="Download a backup of everything you can see">Backup</button>',
    );
    $("bk").onclick = startBackup;
  }
  document.querySelectorAll("#view .fm select[data-people]").forEach((sel) => {
    const ps = sel.closest(".fm").querySelector("select[name=project]");
    if (!ps) return;
    const fill = () => {
      const cur = sel.value;
      sel.innerHTML = memberOpts(ps.value, sel.dataset.people)
        .map((o) => `<option value="${esc(o[0])}">${esc(o[1])}</option>`)
        .join("");
      if ([...sel.options].some((o) => o.value == cur)) sel.value = cur;
    };
    const load = () => {
      fill();
      loadPeople(ps.value).then(() => sel.isConnected && fill());
    };
    ps.addEventListener("change", load);
    load();
  });
};

$("loy").addEventListener("click", () => {
  Object.keys(PPL).forEach((key) => delete PPL[key]);
  Object.keys(PPL_AT).forEach((key) => delete PPL_AT[key]);
});
