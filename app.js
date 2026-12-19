const ROLES = {
  admin: "Company Administrator",
  pm: "Project Manager",
  eng: "Site Engineer",
  safety: "Safety Officer",
  wh: "Warehouse Officer",
  eq: "Equipment Officer",
  acc: "Accountant",
  con: "Contractor",
};
const USERS = [
  ["admin", "Maria Santos", "admin", []],
  ["pm", "Heleina Jaci D. Barroga", "pm", ["P1", "P2"]],
  ["eng", "Crisanto Esotros", "eng", ["P1"]],
  ["safety", "Dherick T. Dob", "safety", ["P1", "P2"]],
  ["wh", "Ivan Paul B. Bandola", "wh", ["P1", "P2", "P3"]],
  ["eq", "Jahziel Christian E. Galvez", "eq", ["P1", "P2", "P3"]],
  ["acc", "Erra Mae O. Dela Cruz", "acc", []],
  ["con", "Ryzen M. Canoy", "con", ["P2"]],
].map((a) => ({ id: a[0], name: a[1], role: a[2], proj: a[3] }));
const GLOBAL = ["admin", "acc"];
const D = {
  projects: [],
  materials: [],
  equipment: [],
  expenses: [],
  incidents: [],
};
const NAVS = {
  dash: ["Dashboard", Object.keys(ROLES)],
  projects: ["Projects", Object.keys(ROLES)],
  materials: ["Materials", ["admin", "pm", "eng", "wh"]],
  equipment: ["Equipment", ["admin", "pm", "eng", "eq"]],
  expenses: ["Expenses", ["admin", "pm", "acc"]],
  incidents: ["Incidents", ["admin", "pm", "eng", "safety"]],
  audit: ["Audit log", ["admin"]],
  matrix: ["Access matrix", ["admin"]],
};
const LOG = [];
let me = null,
  page = "dash",
  q = "",
  f = "";
const ic = (p) =>
  `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC = {
  dash: ic('<path d="M3 13h8V3H3zM13 21h8V11h-8zM13 3h8v6h-8zM3 21h8v-6H3z"/>'),
  projects: ic('<path d="M3 21V8l9-5 9 5v13M9 21v-6h6v6"/>'),
  materials: ic('<path d="M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4"/>'),
  equipment: ic('<path d="M3 20h18M6 20V10l6-6 6 6v10M12 4v6M12 10l-4 4"/>'),
  expenses: ic('<path d="M8 21V4M8 4h5.5a4.5 4.5 0 010 9H8M5 7.5h12M5 10.5h12"/>'),
  incidents: ic('<path d="M12 3l10 18H2zM12 10v5M12 18v.5"/>'),
  audit: ic('<path d="M5 3h10l4 4v14H5zM9 12h6M9 16h6"/>'),
  matrix: ic('<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>'),
};
const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
      c
      ],
  );
const log = (a, d) => {
  LOG.unshift([new Date().toLocaleString(), me ? me.name : "—", a, d]);
  if (typeof saveActivity === "function") saveActivity(a, d); // kept in Supabase too (features.js)
};
const can = (p) => NAVS[p][1].includes(me.role);
const mine = (a) =>
  GLOBAL.includes(me.role)
    ? a
    : a.filter((x) => me.proj.includes(x.project || x.id));
const pn = (id) => (D.projects.find((p) => p.id == id) || {}).name || id;
function draw() {
  if (page !== lastFilPage) {
    lastFilPage = page;
    q = f = "";
    resetFil();
  }
  $("nav").innerHTML =
    '<b class="brand"><img src="assets/logo.jpg" alt="BuildTrack" /></b>' +
    Object.keys(NAVS)
      .filter(can)
      .map(
        (k) =>
          `<button data-p="${k}" class="${k == page ? "on" : ""}">${IC[k]}${NAVS[k][0]}</button>`,
      )
      .join("");
  $("nav")
    .querySelectorAll("button")
    .forEach(
      (b) =>
      (b.onclick = () => {
        page = b.dataset.p;
        q = f = "";
        draw();
      }),
    );
  $("av").textContent = me.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2);
  $("ttl").textContent = NAVS[page][0];
  $("who").textContent =
    me.name +
    " · " +
    ROLES[me.role] +
    (GLOBAL.includes(me.role)
      ? " · all projects"
      : " · assigned projects only");
  $("view").innerHTML = VIEWS[page]();
  const s = $("s");
  if (s) {
    s.oninput = () => {
      q = s.value;
      const pos = s.selectionStart;
      draw();
      $("s").focus();
      $("s").setSelectionRange(pos, pos);
    };
  }
  const sf = $("f");
  if (sf)
    sf.onchange = () => {
      f = sf.value;
      draw();
    };
  document.querySelectorAll("[data-ap]").forEach(
    (b) =>
    (b.onclick = () => {
      const e = D.expenses.find((x) => x.id == b.dataset.ap);
      e.status = "Approved";
      log("Expense approved", e.id);
      draw();
    }),
  );
}
const tbl = (h, rows) =>
  `<div class="wrap"><table><thead><tr>${h.map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>${rows.length ? rows.join("") : `<tr><td colspan="${h.length}">No records match. Clear the search or filter.</td></tr>`}</tbody></table></div>`;

const FIL = { proj: "", type: "", cond: "", from: "", to: "" };
const resetFil = () => (FIL.proj = FIL.type = FIL.cond = FIL.from = FIL.to = "");
let lastFilPage = "";
const filtersOn = () =>
  !!(q || f || FIL.proj || FIL.type || FIL.cond || FIL.from || FIL.to);
const pageRows = () =>
  G[page]
    ? D.g[page]
    : ({
        projects: D.projects,
        tasks: D.tasks,
        purchases: D.purch,
        materials: D.materials,
        equipment: D.equipment,
        expenses: D.expenses,
        incidents: D.incidents,
      }[page] || []);
const recDate = (o) => {
  const d = new Date(o.ts || o.at || "");
  return isNaN(d) ? null : d;
};
const pick = (key, label, list, cur) =>
  list.length
    ? `<select data-fl="${key}" aria-label="${label}"><option value="">${label}: all</option>${list
        .map((o) => {
          o = Array.isArray(o) ? o : [o, o];
          return `<option value="${esc(o[0])}" ${o[0] == cur ? "selected" : ""}>${esc(o[1])}</option>`;
        })
        .join("")}</select>`
    : "";
const clearBtn = () =>
  filtersOn()
    ? '<button class="btn alt sm" type="button" id="fclr">Clear filters</button>'
    : "";
const tools = (opts) => {
  const rows = pageRows(),
    uniq = (k) => [...new Set(rows.map((r) => r[k]).filter(Boolean))].sort(),
    st = opts || uniq("status"),
    pids =
      page == "projects"
        ? []
        : [...new Set(rows.map((r) => r.project).filter(Boolean))]
            .filter((id) => mine([{ project: id }]).length)
            .map((id) => [id, pn(id)]),
    dated = page != "projects" && rows.some((r) => r.ts || r.at);
  return `<div class="tools"><input id="s" placeholder="Search" aria-label="Search" value="${esc(q)}">${
    st.length
      ? `<select id="f" aria-label="Filter by status"><option value="">Status: all</option>${st.map((o) => `<option ${o == f ? "selected" : ""}>${o}</option>`).join("")}</select>`
      : ""
  }${pick("proj", "Project", pids, FIL.proj)}${pick("type", "Type", uniq("type"), FIL.type)}${
    page == "materials" ? pick("cond", "Condition", uniq("condition"), FIL.cond) : ""
  }${
    dated
      ? `<label class="dl">From<input type="date" data-fl="from" value="${esc(FIL.from)}"></label><label class="dl">To<input type="date" data-fl="to" value="${esc(FIL.to)}"></label>`
      : ""
  }${clearBtn()}</div>`;
};
const m = (o) => {
  if (!Object.values(o).join(" ").toLowerCase().includes(q.toLowerCase()))
    return false;
  if (f && o.status != f) return false;
  if (FIL.proj && (page == "projects" ? o.id : o.project) != FIL.proj)
    return false;
  if (FIL.type && o.type != FIL.type) return false;
  if (FIL.cond && o.condition != FIL.cond) return false;
  if (FIL.from || FIL.to) {
    const d = recDate(o);
    if (!d) return false;
    if (FIL.from && d < new Date(FIL.from + "T00:00:00")) return false;
    if (FIL.to && d > new Date(FIL.to + "T23:59:59.999")) return false;
  }
  return true;
};
const tagc = (s) =>
  /^(Approved|Closed|Available|In progress|Low|Done|Active|Paid|Reviewed|Resolved|Completed|Posted|Recorded|Logged|Assigned|Brand new)$/.test(
    s,
  )
    ? "ok"
    : /^(Pending|Reserved|Planning|Planned|Investigating|Medium|Requested|Not started|Open|Submitted|On hold|Used|Refurbished|Unconfirmed)$/.test(
      s,
    )
      ? "hv"
      : /^(Maintenance|Major|Rejected|High|Critical|Locked|Deactivated|Inactive|Defective|Damaged)$/.test(
        s,
      )
        ? "bad"
        : "";
const T = (s) => `<span class="tag ${tagc(s)}">${esc(s)}</span>`;
const peso = (n) => "₱" + n.toLocaleString();
const ring = (p) =>
  `<svg width="64" height="64" viewBox="0 0 64 64" role="img" aria-label="${p}% complete"><circle cx="32" cy="32" r="26" fill="none" style="stroke:var(--line)" stroke-width="8"/><circle cx="32" cy="32" r="26" fill="none" style="stroke:var(--hv)" stroke-width="8" stroke-dasharray="${(p * 1.6336).toFixed(1)} 163.4" transform="rotate(-90 32 32)"/><text x="32" y="37" text-anchor="middle" font-size="14" font-weight="800" fill="currentColor" font-family="Archivo">${p}%</text></svg>`;
const cards = () =>
  `<div class="pc">${mine(D.projects)
    .map(
      (p) =>
        `<div class="proj" style="border-top-color:var(${p.status == "Planning" ? "--steel" : "--hv"})">${ring(p.progress)}<div><strong>${esc(p.name)}</strong><div class="note" style="margin:0">${esc(p.site)}</div>${T(p.status)}</div></div>`,
    )
    .join("")}</div>`;
const donut = (it) => {
  const t = it.reduce((a, b) => a + b[1], 0) || 1,
    c = 251.3;
  let o = 0;
  return `<div style="display:flex;gap:1rem;align-items:center;flex-wrap:wrap"><svg width="110" height="110" viewBox="0 0 110 110" role="img" aria-label="Expense split"><g transform="rotate(-90 55 55)">${it
    .map((a) => {
      const l = (a[1] / t) * c,
        s = `<circle cx="55" cy="55" r="40" fill="none" stroke-width="16" style="stroke:var(${a[2]})" stroke-dasharray="${l.toFixed(1)} ${c}" stroke-dashoffset="${(-o).toFixed(1)}"/>`;
      o += l;
      return s;
    })
    .join(
      "",
    )}</g></svg><div class="lg" style="flex-direction:column;margin:0">${it.map((a) => `<span><b style="background:var(${a[2]})"></b>${a[0]} ${peso(a[1])}</span>`).join("")}</div></div>`;
};
const charts = () => {
  let h = "";
  if (can("expenses")) {
    const x = mine(D.expenses),
      s = (k) =>
        x.filter((a) => a.status == k).reduce((a, b) => a + b.amount, 0);
    h += `<div class="panel"><h3>Expenses by status</h3>${donut([
      ["Pending", s("Pending"), "--hv"],
      ["Approved", s("Approved"), "--ok"],
    ])}</div>`;
  }
  if (can("equipment")) {
    const e = mine(D.equipment),
      st = [
        ["In use", "--hv"],
        ["Reserved", "--steel"],
        ["Available", "--ok"],
        ["Maintenance", "--bad"],
      ];
    h += `<div class="panel"><h3>Equipment status</h3><div class="stack" role="img" aria-label="Equipment status split">${st.map((s) => `<div style="flex:${e.filter((a) => a.status == s[0]).length};background:var(${s[1]})"></div>`).join("")}</div><div class="lg">${st.map((s) => `<span><b style="background:var(${s[1]})"></b>${s[0]} ${e.filter((a) => a.status == s[0]).length}</span>`).join("")}</div></div>`;
  }
  if (can("materials")) {
    h += `<div class="panel"><h3>Stock against reorder level</h3>${mine(
      D.materials,
    )
      .map((a) => {
        const mx = a.min * 2;
        return `<div style="font-size:13px">${esc(a.item)}</div><div class="bar"><i class="${a.qty < a.min ? "low" : ""}" style="width:${Math.min(100, (a.qty / mx) * 100)}%"></i><u style="left:50%" title="Reorder level"></u></div>`;
      })
      .join(
        "",
      )}<div class="note" style="margin:0">Black marker is the reorder level.</div></div>`;
  }
  return h ? `<div class="grid2">${h}</div>` : "";
};
const VIEWS = {
  dash() {
    const p = mine(D.projects),
      x = mine(D.expenses),
      i = mine(D.incidents),
      mt = mine(D.materials).filter((a) => a.qty < a.min);
    return (
      `<div class="kpis"><div class="kpi"><span>Active projects</span><strong>${p.length}</strong></div><div class="kpi"><span>Pending expenses</span><strong>${can("expenses") ? x.filter((a) => a.status == "Pending").length : "—"}</strong></div><div class="kpi"><span>Open incidents</span><strong>${can("incidents") ? i.filter((a) => a.status != "Closed").length : "—"}</strong></div><div class="kpi"><span>Low stock items</span><strong>${can("materials") ? mt.length : "—"}</strong></div></div>
 ${charts()}<p class="note">Figures count only the projects and modules this role may see.</p>` +
      VIEWS.projects()
    );
  },
  projects() {
    const r = mine(D.projects)
      .filter((a) => m(a) && (!f || a.status == f))
      .map(
        (a) =>
          `<tr><td>${esc(a.name)}</td><td>${esc(a.site)}</td><td>${T(a.status)}</td><td>${a.progress}%</td><td>${me.role == "con" ? "Restricted" : esc(a.budget)}</td></tr>`,
      );
    return (
      cards() +
      (page == "projects" ? tools(["In progress", "Planning"]) : "") +
      tbl(["Project", "Site", "Status", "Progress", "Budget"], r) +
      (me.role == "con"
        ? '<p class="note">Contractors cannot view contract or financial values.</p>'
        : "")
    );
  },
  materials() {
    const r = mine(D.materials)
      .filter((a) => m(a))
      .map(
        (a) =>
          `<tr><td>${esc(a.item)}</td><td>${esc(pn(a.project))}</td><td>${a.qty} ${esc(a.unit)}</td><td>${a.qty < a.min ? '<span class="tag bad">Reorder</span>' : '<span class="tag ok">OK</span>'}</td></tr>`,
      );
    return tools() + tbl(["Material", "Project", "On hand", "Stock"], r);
  },
  equipment() {
    const r = mine(D.equipment)
      .filter((a) => m(a) && (!f || a.status == f))
      .map(
        (a) =>
          `<tr><td>${esc(a.name)}</td><td>${esc(pn(a.project))}</td><td>${T(a.status)}</td><td>${esc(a.due)}</td></tr>`,
      );
    return (
      tools(["In use", "Reserved", "Available", "Maintenance"]) +
      tbl(["Equipment", "Project", "Status", "Next date"], r)
    );
  },
  expenses() {
    const ap = ["admin", "acc"].includes(me.role),
      r = mine(D.expenses)
        .filter((a) => m(a) && (!f || a.status == f))
        .map(
          (a) =>
            `<tr><td>${a.id}</td><td>${esc(pn(a.project))}</td><td>${esc(a.desc)}</td><td>${peso(a.amount)}</td><td>${T(a.status)}</td><td>${ap && a.status == "Pending" ? `<button class="btn sm" data-ap="${a.id}">Approve</button>` : ""}</td></tr>`,
        );
    return (
      tools(["Pending", "Approved"]) +
      tbl(["ID", "Project", "Description", "Amount", "Status", ""], r) +
      (ap
        ? ""
        : '<p class="note">Only the Accountant and Administrator can approve expenses.</p>')
    );
  },
  incidents() {
    const r = mine(D.incidents)
      .filter((a) => m(a))
      .map(
        (a) =>
          `<tr><td>${a.id}</td><td>${esc(pn(a.project))}</td><td>${T(a.level)}</td><td>${esc(a.desc)}</td><td>${T(a.status)}</td></tr>`,
      );
    return tools() + tbl(["ID", "Project", "Level", "Summary", "Status"], r);
  },
  audit() {
    return tbl(
      ["Time", "User", "Event", "Detail"],
      LOG.map((l) => `<tr>${l.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`),
    );
  },
  matrix() {
    const fn = [
      ["Manage users", "admin"],
      ["View projects", "admin,pm,eng,safety,wh,eq,acc,con*"],
      ["Edit materials", "admin,wh"],
      ["Reserve equipment", "admin,pm,eq"],
      ["Approve expenses", "admin,acc"],
      ["Report incidents", "admin,pm,eng,safety"],
      ["View audit log", "admin"],
    ];
    const ks = Object.keys(ROLES);
    return (
      tbl(
        ["Function", ...ks.map((k) => ROLES[k].split(" ").pop())],
        fn.map(
          (a) =>
            `<tr><td>${a[0]}</td>${ks.map((k) => `<td>${a[1].split(",").some((x) => x.replace("*", "") == k) ? (a[1].includes(k + "*") ? "Limited" : "✓") : ""}</td>`).join("")}</tr>`,
        ),
      ) +
      '<p class="note">Project managers, engineers, safety officers and contractors see only assigned projects.</p>'
    );
  },
};
$("out").onclick = () => {
  log("Logout", "");
  me = null;
  $("app").style.display = "none";
  $("login").style.display = "grid";
};

D.tasks = [];
D.purch = [];
D.incidents.forEach((i) => {
  i.level = i.level == "Minor" ? "Low" : "High";
});
const CAPS = [
  ["approveExp", "Approve or reject expenses", "admin,acc"],
  ["reqExp", "Submit or record expenses", "pm,acc"],
  ["reqPurch", "Submit purchase requests", "pm,eng,wh"],
  ["approvePurch", "Approve or reject purchase requests", "admin,acc"],
  ["matEdit", "Add materials, record stock in and out", "wh"],
  ["reqEquip", "Request equipment reservations", "pm,eng"],
  ["apprEquip", "Approve or reject reservations", "eq"],
  ["newInc", "Create incident reports", "safety"],
  ["updInc", "Update investigation status", "safety"],
  ["taskNew", "Create and assign tasks", "pm"],
  ["taskProg", "Update task progress", "pm,eng,safety,wh,eq,acc,con"],
  ["userMgmt", "Manage user accounts", "admin"],
].map((c) => ({ k: c[0], l: c[1], r: c[2].split(",") }));
const can2 = (c) => CAPS.find((x) => x.k == c).r.includes(me.role);
const g = (c) => can2(c) || (log("Access denied", c), draw(), false);
let CUR = null,
  ARM = "";
const bad = (t) => {
  const e = (CUR || document).querySelector(".err");
  if (e && e.isConnected) e.textContent = t;
  else toast(t, true);
  return false;
};
const projOpts = () => mine(D.projects).map((p) => [p.id, p.name]);
const btn = (a, t) =>
  `<button class="btn sm" data-a="${esc(a)}">${t}</button> `;
const btnD = (a, t) =>
  `<button class="btn sm danger" data-a="${esc(a)}">${t}</button> `;

const canDelAnn = (r) =>
  !!me && (me.role == "admin" || (me.role == "pm" && !!r.byEmail && r.byEmail == me.email));
const AREA = ["msg", "note", "desc", "scope", "details", "description"];
const PESO = ["amount", "bud"];
const fm = (t, fs, k, b) =>
  `<div class="panel fm" style="margin-bottom:1rem"><h3>${t}</h3><div class="tools">${fs
    .map((f) => {
      if (f[2])
        return `<select name="${f[0]}" aria-label="${f[1]}" ${f[3] || ""}>${f[2]
          .map((o) => {
            o = Array.isArray(o) ? o : [o, o];
            return `<option value="${esc(o[0])}">${esc(o[1])}</option>`;
          })
          .join("")}</select>`;
      if (AREA.includes(f[0]))
        return `<textarea name="${f[0]}" class="big" rows="5" placeholder="${f[1]}" aria-label="${f[1]}"></textarea>`;
      const inp = `<input name="${f[0]}" placeholder="${f[1]}" aria-label="${f[1]}" ${f[3] || ""}>`;
      return PESO.includes(f[0])
        ? `<span class="pesoin"><i aria-hidden="true">\u20b1</i>${inp}</span>`
        : inp;
    })
    .join(
      "",
    )}<button class="btn" data-a="${k}:">${b}</button></div><div class="err" id="fe"></div></div>`;
const pb = (p) =>
  `<div class="bar" style="margin:0 0 .2rem;min-width:90px"><i style="width:${p}%"></i></div>${p}%`;
const A = {
  exp(_, v) {
    if (!g("reqExp")) return;
    if (!v.desc.trim() || !(+v.amount > 0))
      return bad("Enter a description and an amount above zero.");
    D.expenses.push({
      id: "E-" + (101 + D.expenses.length),
      project: v.project,
      desc: v.desc.trim(),
      amount: +v.amount,
      status: "Pending",
      by: me.role,
    });
    log("Expense requested", v.desc);
    draw();
  },
  pur(_, v) {
    if (!g("reqPurch")) return;
    if (!v.item.trim() || !(+v.qty > 0))
      return bad("Enter a material and a quantity above zero.");
    D.purch.push({
      id: "R-" + (1 + D.purch.length),
      project: v.project,
      item: v.item.trim(),
      qty: +v.qty,
      status: "Pending",
      by: me.role,
    });
    log("Purchase request", v.item);
    draw();
  },
  tsk(_, v) {
    if (!g("taskNew")) return;
    if (!v.title.trim()) return bad("Enter a task title.");
    if (!(v.desc || "").trim()) return bad("Describe the task.");
    if (!TASK_WHO.some((o) => o[0] == v.who))
      return bad("Choose which role the task is for.");
    const who = v.assignee ? teamMember(v.assignee, v.project, v.who) : null;
    if (v.assignee && !who)
      return bad("Choose a person who is on this project with that role.");
    D.tasks.push({
      assignee: who ? who.id : undefined,
      assigneeName: who ? who.name : undefined,
      id: "T" + (1 + D.tasks.length),
      project: v.project,
      title: v.title.trim(),
      desc: (v.desc || "").trim(),
      who: v.who,
      pct: 0,
      status: "Not started",
    });
    log("Task created", v.title);
    draw();
  },
  inc(_, v) {
    if (!g("newInc")) return;
    if (!v.desc.trim()) return bad("Describe what happened.");
    D.incidents.push({
      id: "I-" + (21 + D.incidents.length),
      project: v.project,
      level: v.level,
      desc: v.desc.trim(),
      status: "Open",
    });
    log("Incident reported", v.level);
    draw();
  },
  mat(_, v) {
    if (!g("matEdit")) return;
    if (!v.item.trim() || !(+v.qty >= 0) || v.qty == "")
      return bad("Enter a material and a quantity.");
    D.materials.push({
      project: v.project,
      item: v.item.trim(),
      qty: +v.qty,
      unit: v.unit || "pcs",
      min: 50,
    });
    log("Material added", v.item);
    draw();
  },
  stk(a) {
    if (!g("matEdit")) return;
    const [i, d] = a.split("|"),
      r = D.materials[i];
    if (!mine([r]).length) return;
    r.qty = Math.max(0, r.qty + +d);
    log(d > 0 ? "Stock in" : "Stock out", r.item + " " + d);
    draw();
  },
  task(id) {
    if (!g("taskProg")) return;
    const t = D.tasks.find((x) => x.id == id);
    if (!t || !mine([t]).length || !taskSeen(t)) {
      log("Access denied", id);
      return draw();
    }
    t.pct = Math.min(100, t.pct + 10);
    t.status = t.pct >= 100 ? "Done" : "In progress";
    log("Task progress", t.title + " " + t.pct + "%");
    draw();
  },
  set(a) {
    const [c, id, s] = a.split("|"),
      L = {
        exp: [D.expenses, "id", "approveExp"],
        pur: [D.purch, "id", "approvePurch"],
        eqp: [D.equipment, "name", s == "Requested" ? "reqEquip" : "apprEquip"],
        inc: [D.incidents, "id", "updInc"],
      }[c];
    if (!g(L[2])) return;
    const r = L[0].find((x) => x[L[1]] == id);
    if (!mine([r]).length) return;
    r.status = s;
    log(c + " " + s, id);
    draw();
  },
};
const od = draw;
draw = function () {
  od();
  document.querySelectorAll("[data-a]").forEach(
    (b) =>
    (b.onclick = () => {
      const s = b.dataset.a,
        i = s.indexOf(":"),
        v = {};
      document
        .querySelectorAll(".fm [name]")
        .forEach((x) => (v[x.name] = x.value));
      A[s.slice(0, i)](s.slice(i + 1), v);
    }),
  );
};
const NA = { ...NAVS },
  ALL = Object.keys(ROLES);

const TASK_WHO = [["all", "All roles"], ...Object.entries(ROLES)];
const whoLabel = (w) => (w == "all" ? "All roles" : ROLES[w] || w);

const taskSeen = (t) =>
  ["admin", "pm"].includes(me.role) ||
  ((t.who == me.role || t.who == "all") && (!t.assignee || t.assignee == me.uid));
Object.keys(NAVS).forEach((k) => delete NAVS[k]);
Object.assign(NAVS, {
  dash: NA.dash,
  projects: NA.projects,
  tasks: ["Tasks", ALL],
  materials: NA.materials,
  purchases: ["Purchase requests", ["admin", "pm", "eng", "wh", "acc"]],
  equipment: NA.equipment,
  expenses: NA.expenses,
  incidents: NA.incidents,
  role: ["My responsibilities", ALL],
  users: ["Users", ["admin"]],
  audit: NA.audit,
  matrix: NA.matrix,
});
IC.tasks = ic('<path d="M9 11l3 3 8-8M4 12v8h16v-5"/>');
IC.purchases = ic('<path d="M3 4h3l2 12h10l2-8H7M9 20h.5M17 20h.5"/>');
IC.users = ic(
  '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 010 8"/>',
);
IC.role = ic(
  '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
);
VIEWS.tasks = () => {
  const r = mine(D.tasks)
    .filter((t) => taskSeen(t) && m(t))
    .map(
      (t) =>
        `<tr><td>${esc(t.title)}</td><td>${esc(trunc(t.desc || ""))}</td><td>${esc(pn(t.project))}</td><td>${esc(whoLabel(t.who))}${t.assigneeName ? `<div class="note" style="margin:0">${esc(t.assigneeName)}</div>` : ""}</td><td>${T(t.status)}</td><td>${pb(t.pct)}</td><td>${can2("taskProg") && t.pct < 100 ? btn("task:" + t.id, "+10%") : ""}${edBtn("tasks", t)}</td></tr>`,
    );
  return (
    (can2("taskNew")
      ? fm(
        "Create and assign a task",
        [
          ["project", "Project", projOpts()],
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
        "Create task",
      )
      : "") +
    tools() +
    tbl(["Task", "Description", "Project", "Assigned to", "Status", "Progress", ""], r)
  );
};
VIEWS.purchases = () => {
  const ap = can2("approvePurch"),
    r = mine(D.purch)
      .filter(m)
      .map(
        (a) =>
          `<tr><td>${a.id}</td><td>${esc(pn(a.project))}</td><td>${esc(a.item)}</td><td>${a.qty}</td><td>${esc(ROLES[a.by])}</td><td>${T(a.status)}</td><td>${ap && a.status == "Pending" ? btn("set:pur|" + a.id + "|Approved", "Approve") + btn("set:pur|" + a.id + "|Rejected", "Reject") : ""}${edBtn("purch", a)}</td></tr>`,
      );
  return (
    (can2("reqPurch")
      ? fm(
        "New purchase request",
        [
          ["project", "Project", projOpts()],
          ["item", "Material"],
          ["qty", "Quantity", null, 'type="number" min="1"'],
        ],
        "pur",
        "Submit request",
      )
      : "") +
    tools() +
    tbl(["ID", "Project", "Material", "Qty", "From", "Status", ""], r) +
    (ap
      ? ""
      : '<p class="note">Only the Accountant and Administrator approve purchase requests.</p>')
  );
};
VIEWS.materials = () => {
  const w = can2("matEdit"),
    r = mine(D.materials)
      .filter(m)
      .map((a) => {
        const i = D.materials.indexOf(a);
        return `<tr><td>${esc(a.item)}</td><td>${esc(pn(a.project))}</td><td>${a.qty} ${esc(a.unit)}</td><td>${a.qty < a.min ? '<span class="tag bad">Reorder</span>' : '<span class="tag ok">OK</span>'}</td><td>${w ? btn("stk:" + i + "|50", "Stock in +50") + btn("stk:" + i + "|-50", "Stock out -50") : ""}</td></tr>`;
      });
  return (
    (w
      ? fm(
        "Add a material",
        [
          ["project", "Project", projOpts()],
          ["item", "Material"],
          ["qty", "Quantity", null, 'type="number" min="0"'],
          ["unit", "Unit"],
        ],
        "mat",
        "Add material",
      )
      : "") +
    tools() +
    tbl(["Material", "Project", "On hand", "Stock", ""], r)
  );
};
VIEWS.equipment = () => {
  const r = mine(D.equipment)
    .filter((a) => m(a) && (!f || a.status == f))
    .map(
      (a) =>
        `<tr><td>${esc(a.name)}</td><td>${esc(pn(a.project))}</td><td>${T(a.status)}</td><td>${esc(a.due)}</td><td>${a.status == "Available" && can2("reqEquip") ? btn("set:eqp|" + a.name + "|Requested", "Request") : ""}${a.status == "Requested" && can2("apprEquip") ? btn("set:eqp|" + a.name + "|Reserved", "Approve") + btn("set:eqp|" + a.name + "|Available", "Reject") : ""}${edBtn("equipment", a)}</td></tr>`,
    );
  return (
    tools(["In use", "Requested", "Reserved", "Available", "Maintenance"]) +
    tbl(["Equipment", "Project", "Status", "Next date", ""], r)
  );
};
VIEWS.expenses = () => {
  const ap = can2("approveExp"),
    r = mine(D.expenses)
      .filter((a) => m(a) && (!f || a.status == f))
      .map(
        (a) =>
          `<tr><td>${a.id}</td><td>${esc(pn(a.project))}</td><td>${esc(a.desc)}</td><td>${peso(a.amount)}</td><td>${T(a.status)}</td><td>${ap && a.status == "Pending" ? btn("set:exp|" + a.id + "|Approved", "Approve") + btn("set:exp|" + a.id + "|Rejected", "Reject") : a.status == "Approved" && ap ? btn("set:exp|" + a.id + "|Paid", "Mark paid") : ""}${edBtn("expenses", a)}</td></tr>`,
      );
  return (
    (can2("reqExp")
      ? fm(
        "New expense request",
        [
          ["project", "Project", projOpts()],
          ["desc", "Description"],
          ["amount", "Amount (PHP)", null, 'type="number" min="1"'],
        ],
        "exp",
        "Submit for approval",
      )
      : "") +
    tools(["Pending", "Approved", "Rejected"]) +
    tbl(["ID", "Project", "Description", "Amount", "Status", ""], r) +
    (ap
      ? ""
      : '<p class="note">Only the Accountant and Administrator can approve or reject expenses.</p>')
  );
};
VIEWS.incidents = () => {
  const nx = { Open: "Investigating", Investigating: "Closed" },
    u = can2("updInc"),
    r = mine(D.incidents)
      .filter(m)
      .map(
        (a) =>
          `<tr><td>${a.id}</td><td>${esc(pn(a.project))}</td><td>${T(a.level)}</td><td>${esc(a.desc)}</td><td>${T(a.status)}</td><td>${u && nx[a.status] ? btn("set:inc|" + a.id + "|" + nx[a.status], "Mark " + nx[a.status].toLowerCase()) : ""}${edBtn("incidents", a)}</td></tr>`,
      );
  return (
    (can2("newInc")
      ? fm(
        "Report an incident",
        [
          ["project", "Project", projOpts()],
          ["level", "Severity", ["Low", "Medium", "High", "Critical"]],
          ["desc", "What happened"],
        ],
        "inc",
        "Create report",
      )
      : "") +
    tools() +
    tbl(["ID", "Project", "Severity", "Summary", "Status", ""], r)
  );
};
VIEWS.users = () =>
  tbl(
    ["Name", "Role", "Projects", "Status", ""],
    USERS.map((u) => {
      const s = u.off ? "Deactivated" : u.locked ? "Locked" : "Active";
      return `<tr><td>${esc(u.name)}</td><td>${esc(ROLES[u.role])}</td><td>${u.proj.length ? u.proj.join(", ") : "All"}</td><td>${T(s)}</td><td>${u.id == me.id ? "" : btn("user:" + u.id, s == "Active" ? "Deactivate" : "Reactivate")}</td></tr>`;
    }),
  );
VIEWS.matrix = () => {
  const ks = Object.keys(ROLES);
  return (
    tbl(
      ["Function", ...ks.map((k) => ROLES[k].split(" ").pop())],
      CAPS.map(
        (c) =>
          `<tr><td>${c.l}</td>${ks.map((k) => `<td>${c.r.includes(k) ? "\u2713" : ""}</td>`).join("")}</tr>`,
      ),
    ) +
    '<p class="note">Every action is also checked on use, and refused actions are written to the audit log. Project managers, engineers, safety officers and contractors see only assigned projects.</p>'
  );
};
const R = {
  admin: [
    "Full system access",
    "+View all company projects|Create, edit and delete projects|Assign Project Managers to projects|+Manage all user accounts|+Deactivate and reactivate employee accounts|Manage contractor records|View all employee assignments|+Monitor project schedules and progress|+View material and equipment inventories|+Monitor all project expenses|+Approve or reject financial transactions|View company-wide reports|Access restricted documents and financial records|+Monitor system activity and user logs|+View system permissions",
    "",
  ],
  pm: [
    "Assigned projects only",
    "+View assigned projects only|Update project information|Create project schedules|+Create, assign and manage tasks|+Assign employees to tasks|+Monitor task completion|Manage contractor assignments|+Submit material purchase requests|+Request equipment reservations|+Monitor material availability|+Monitor equipment usage|+Track project progress|Submit progress reports|Review site reports|+Monitor project expenses|+Submit expense requests for approval|Upload project documents|View performance reports",
    "Cannot access unassigned projects or approve financial transactions.",
  ],
  eng: [
    "Site operations",
    "+View assigned project details|View assigned schedules|+View assigned construction tasks|+Update task progress|Record completed activities|Submit daily site reports|+Monitor actual construction progress|Report construction delays|Record material usage|Report insufficient materials|+Request additional materials|+Request equipment for site operations|Upload site photographs and documents|Report construction issues|View assigned employee information",
    "Cannot approve expenses or purchase requests, or open restricted financial documents.",
  ],
  safety: [
    "Workplace safety",
    "+View assigned project details|+View construction site information|Record safety inspections|Document potential hazards|+Create incident reports|+Record accident details|+Classify severity (Low, Medium, High, Critical)|+Update investigation status|Monitor reported safety violations|Upload incident photographs|Record corrective actions|+Monitor resolution of incidents|Submit inspection reports|+View previous incident records|Monitor safety-related concerns",
    "Cannot approve financial transactions or change project financial records.",
  ],
  wh: [
    "Material inventory",
    "+View material inventory|+Add new material records|Update material information|+Record incoming materials|+Record outgoing materials|+Monitor available stock|+Update stock levels|+Monitor low-stock materials|Record deliveries|Assign materials to projects|Track material distribution|Record damaged materials|+Submit material purchase requests|View material transaction history|Generate inventory reports",
    "Cannot approve purchase requests or financial transactions.",
  ],
  eq: [
    "Equipment management",
    "+View equipment inventory|Register new equipment|Update equipment information|+Monitor equipment availability|Update equipment condition|Record equipment usage|Assign equipment to projects|+Manage equipment reservations|+Approve or reject reservations|Monitor borrowing and returns|Record maintenance schedules|Report damaged equipment|Update maintenance status|Monitor utilization|Generate equipment reports",
    "Cannot approve equipment-related expenses or other financial transactions.",
  ],
  acc: [
    "Financial management",
    "+View project financial information|+Record project expenses|+Review submitted expense requests|+Approve or reject expense requests|+Monitor pending financial transactions|Update payment statuses|Record company expenditures|+Monitor project budgets|Compare actual expenses with budgets|Manage billing records|Record contractor billing|Generate financial statements|Monitor income and expenses|Upload financial documents|Maintain transaction histories",
    "Cannot manage user permissions or change project assignments.",
  ],
  con: [
    "Limited project access",
    "+View assigned project details|+View assigned construction tasks|View relevant schedules|+View assigned work requirements|+Update progress of assigned tasks|Submit work accomplishment reports|Upload completed work photographs|Submit project documents|View task deadlines|Report construction delays|Report problems encountered|Submit billing documents|View billing status|View announcements and updates",
    "Cannot see other contractors' records, change employee assignments, approve expenses or view confidential company finances.",
  ],
};
VIEWS.role = () => {
  const r = R[me.role],
    t = r[1].split("|"),
    n = t.filter((x) => x[0] == "+").length;
  return `<div class="panel"><h3>${esc(ROLES[me.role])} (${esc(r[0])})</h3><p class="note">${n} of ${t.length} responsibilities work in this prototype. The rest are planned for the full build.</p><ul class="rl">${t.map((x) => (x[0] == "+" ? `<li class="y">${esc(x.slice(1))}</li>` : `<li class="n">${esc(x)}</li>`)).join("")}</ul>${r[2] ? `<p class="note"><b>Restriction:</b> ${esc(r[2])}</p>` : ""}</div>`;
};
CAPS.push(
  ...[
    ["equipReg", "Register and update equipment", "eq"],
    ["projNew", "Create and delete projects", "admin"],
    ["projUpd", "Update project information", "admin,pm"],
    ["assignPM", "Assign project managers", "admin"],
  ].map((c) => ({ k: c[0], l: c[1], r: c[2].split(",") })),
);
let NID = 100;
const ids = () => ++NID;
D.g = {
  sched: [],
  sitereports: [],
  ann: [],
  cont: [],
  safety: [],
  docs: [],
  stock: [],
  eqlog: [],
  bill: [],
  assign: [],
};
const PP = ["project", "Project", "P"],
  TT = ["type", "Type", "T"],
  AMT = ["amount", "Amount (PHP)", "num"];
const G = {
  sched: {
    t: "Schedules",
    v: ["admin", "pm", "eng", "con"],
    c: ["pm"],
    f: [
      PP,
      ["title", "Milestone"],
      ["start", "Start date", "date"],
      ["end", "End date", "date"],
    ],
    st: "Planned",
    act: [
      [["pm"], "In progress", "Start"],
      [["pm"], "Done", "Mark done"],
    ],
  },
  sitereports: {
    t: "Site reports",
    v: ["admin", "pm", "eng", "con"],
    own: ["con"],
    tr: {
      pm: ["Progress report"],
      eng: [
        "Daily site report",
        "Completed activity",
        "Delay",
        "Construction issue",
        "Material usage",
        "Material shortage",
      ],
      con: ["Work accomplishment", "Delay", "Problem encountered"],
    },
    taskAny: true, 
    f: [PP, ["task", "Task being done", "K"], TT, ["note", "Details"]],
    st: "Submitted",
    act: [[["pm"], "Reviewed", "Mark reviewed"]],
  },
  stock: {
    t: "Stock log",
    v: ["admin", "wh", "pm"],
    ro: true,
    roNote:
      "The stock log is for monitoring only. Record new entries on the Materials page.",
    tr: {
      wh: [
        "Delivery",
        "Stock in",
        "Stock out",
        "Damaged material",
        "Distribution to project",
      ],
    },
    f: [PP, TT, ["item", "Material"], ["qty", "Quantity", "qty"], ["note", "Notes"]],
    st: "Recorded",
    act: [],
  },
  eqlog: {
    t: "Equipment log",
    ro: true,
    roNote:
      "The equipment log is for monitoring only. Record new entries on the Equipment page.",
    v: ["admin", "pm", "eng", "eq"],
    tr: {
      eq: [
        "Usage",
        "Condition update",
        "Assignment",
        "Borrowed",
        "Returned",
        "Maintenance schedule",
        "Maintenance status",
        "Damage report",
      ],
      pm: ["Damage report"],
      eng: ["Damage report"],
    },
    f: [PP, TT, ["item", "Equipment name"], ["note", "Notes"]],
    st: "Logged",
    act: [],
  },
  bill: {
    t: "Billing",
    v: ["admin", "acc", "con"],
    own: ["con"],
    tr: {
      acc: ["Project billing", "Contractor billing"],
      con: ["Contractor billing"],
    },
    f: [PP, TT, ["desc", "Description"], AMT],
    st: "Submitted",
    act: [
      [["acc"], "Paid", "Mark paid"],
      [["acc"], "Rejected", "Reject"],
    ],
  },
  ledger: {
    t: "Ledger",
    v: ["admin", "acc"],
    ro: true,
    roNote:
      "The ledger is a log. It fills in by itself from Expenses and Billing, so there is nothing to enter here. To change a line, update the expense or the bill it came from.",
    tr: {},
    f: [
      PP,
      ["source", "Source"],
      ["ref", "Reference"],
      ["type", "Type"],
      ["desc", "Description"],
      AMT,
    ],
    st: "Recorded",
    act: [],
  },
  safety: {
    t: "Safety log",
    v: ["admin", "pm", "eng", "safety"],
    tr: {
      safety: [
        "Inspection",
        "Hazard",
        "Violation",
        "Corrective action",
        "Inspection report",
        "Safety concern",
      ],
    },
    f: [PP, TT, ["note", "Details"]],
    st: "Open",
    act: [[["safety"], "Resolved", "Resolve"]],
  },
  docs: {
    t: "Documents",
    v: ALL,
    own: ["con"],
    tr: {
      pm: ["Project document", "Contract"],
      eng: ["Site photo", "Technical document"],
      safety: [
        "Incident photo",
        "Incident report",
        "Inspection report",
        "Hazard report",
        "Safety violation notice",
        "Corrective action record",
        "Toolbox talk record",
        "Safety permit or certificate",
      ],
      acc: ["Financial document"],
      con: ["Work photo", "Billing document"],
    },
    vis: (r) =>
      r.viewer
        ? me.role == "admin" ||
          r.viewer == me.uid ||
          (!!r.byEmail && r.byEmail == me.email)
        : !["Contract", "Financial document", "Billing document"].includes(
            r.type,
          ) ||
          ["admin", "acc", "pm"].includes(me.role) ||
          (me.role == "con" && r.by == "con"),
    f: [PP, TT, ["file", "File", "file"], ["viewer", "Who can see it", "V"]],
    st: "Recorded",
    act: [],
  },
  ann: {
    t: "Announcements",
    v: ALL,
    c: ["admin", "pm"],
    f: [PP, ["subject", "Subject"], ["msg", "Description"]],
    st: "Posted",
    act: [],
  },
  assign: {
    t: "Assignments",
    v: ["admin", "pm"],
    c: ["pm"],
    f: [
      PP,
      ["task", "Task", "K"],
      ["contractor", "Assigned to", "U"],
      ["scope", "Scope of work"],
    ],
    st: "Assigned",
    act: [[["pm"], "Completed", "Complete"]],
  },
  cont: {
    t: "Contractors",
    v: ["admin"],
    c: ["admin"],
    f: [
      ["name", "Contractor name"],
      ["trade", "Trade"],
      ["contact", "Contact"],
    ],
    st: "Active",
    act: [
      [["admin"], "Inactive", "Deactivate"],
      [["admin"], "Active", "Reactivate"],
    ],
  },
};

const SETTLED = ["Approved", "Paid"];
const settledSum = (type) =>
  D.g.ledger
    .filter((x) => x.type == type && SETTLED.includes(x.status))
    .reduce((n, x) => n + (+x.amount || 0), 0);
Object.defineProperty(D.g, "ledger", {
  enumerable: true,
  configurable: true,
  get() {
    const from = (x, source, ref, type) => ({
      id: source.toLowerCase() + "-" + x.id,
      project: x.project,
      source,
      ref,
      type,
      desc: x.desc,
      amount: x.amount,
      status: x.status,
      by: x.by,
      byName: x.byName,
      byEmail: x.byEmail,
      at: x.at,
      ts: x.ts,
    });
    const rows = [
      ...D.expenses.map((e) => from(e, "Expense", e.id, "Expenditure")),
      ...D.g.bill.map((b) =>
        from(b, "Billing", "B-" + b.id, b.type == "Project billing" ? "Income" : "Expenditure"),
      ),
    ];
    return rows.sort((a, b) => (+new Date(b.ts || b.at || 0) || 0) - (+new Date(a.ts || a.at || 0) || 0));
  },
});
const cr = (c) => (c.tr ? Object.keys(c.tr) : c.c);
const fmap = (c) =>
  c.f.map(([n, l, k]) =>
    k == "P"
      ? [n, l, projOpts()]
      : k == "K"
        ? [n, l, taskOpts((projOpts()[0] || [])[0], c.taskAny)]
      : k == "U"
        ? [n, l, memberOpts((projOpts()[0] || [])[0], "assign"), 'data-people="assign"']
      : k == "V"
        ? [n, l, memberOpts((projOpts()[0] || [])[0], "viewer"), 'data-people="viewer"']
      : k == "C"
        ? [n, l, contractorOpts()]
      : k == "T"
        ? [n, l, c.tr[me.role]]
        : k == "date"
          ? [n, l, null, `type="date" title="${l}"`]
          : k == "num"
            ? [n, l, null, `type="number" min="1" title="${l}"`]
            : k == "file"
              ? [
                n,
                l,
                null,
                `type="file" accept=".pdf,.png,.jpg,.jpeg,.docx,.xlsx" title="${l}"`,
              ]
              : [n, l],
  );
const trunc = (t, n = 90) =>
  String(t).length > n ? String(t).slice(0, n).trimEnd() + "\u2026" : String(t);
const tn = (id) =>
  id == "general"
    ? "General (no specific task)"
    : (D.tasks.find((t) => t.id == id) || {}).title || id || "";
const when = (r) => (r.ts ? new Date(r.ts).toLocaleString() : r.at || "");
const whoName = (r) => r.byName || ROLES[r.by] || "";
const cellText = (f, r) =>
  f[0] == "project"
    ? pn(r.project)
    : f[2] == "V"
      ? r.viewerName || "Everyone with access to the project"
    : f[2] == "num"
      ? peso(r[f[0]])
      : f[2] == "file"
        ? r.file.split("|")[0] +
          " (" +
          Math.round(r.file.split("|")[1] / 1024) +
          " KB)"
        : f[2] == "K"
          ? tn(r[f[0]])
          : (r[f[0]] ?? "");
const gview = (k) => () => {
  const c = G[k],
    hp = c.f.some((f) => f[2] == "P");
  const rows = D.g[k]
    .filter(
      (r) =>
        (!hp || mine([r]).length) &&
        (!c.own || !c.own.includes(me.role) || r.by == me.role) &&
        (!c.vis || c.vis(r)) &&
        m(r),
    )
    .map(
      (r) =>
        `<tr data-rec="${k}|${r.id}">${c.f
          .map(
            (f) =>
              `<td>${esc(AREA.includes(f[0]) ? trunc(cellText(f, r)) : cellText(f, r))}</td>`,
          )
          .join("")}<td>${esc(whoName(r))}</td><td>${esc(when(r))}</td><td>${T(r.status)}</td><td>${c.act
          .filter((a) => a[0].includes(me.role) && r.status != a[1])
          .map((a) => btn("gs:" + k + "|" + r.id + "|" + a[1], a[2]))
          .join("")}${edBtn(k, r)}${k == "docs" ? btn("vw:" + r.id, "View") + btn("dl:" + r.id, "Download") : ""}${k == "ann" && canDelAnn(r) ? btnD("adel:" + r.id, "Delete") : ""}</td></tr>`,
    );
  return (
    (c.ro
      ? `<p class="note">${esc(c.roNote)}</p>`
      : cr(c).includes(me.role)
        ? fm("New entry: " + c.t, fmap(c), "gn:" + k, "Save")
        : "") +
    tools() +
    tbl([...c.f.map((f) => f[1]), "By", "Date", "Status", ""], rows)
  );
};
A.gn = function (a, v) {
  const k = a.replace(/:$/, ""),
    c = G[k];
  if (c.ro || !cr(c).includes(me.role)) {
    log("Access denied", "create " + k);
    return draw();
  }
  const r = {};
  for (const f of c.f) {
    const x = (v[f[0]] || "").trim();
    if (f[2] == "V") {
      if (!x) continue;
      const u = peopleOf(v.project).find((p) => p.id == x && p.id != me.uid);
      if (!u) return bad("Choose a person who is on the selected project.");
      r.viewer = u.id;
      r.viewerName = u.name;
      continue;
    }
    if (!x) return bad("Fill in: " + f[1] + ".");
    if (f[2] == "U") {
      const u = peopleOf(v.project).find((p) => p.id == x && p.role != "admin");
      if (!u) return bad("Choose a person who is assigned to the selected project.");
      r[f[0]] = u.name + " (" + ROLES[u.role] + ")";
      r.assignee = u.id;
      continue;
    }
    if (f[2] == "T" && !c.tr[me.role].includes(x))
      return bad("Your role cannot file this type.");
    if (f[2] == "num") {
      if (!(+x > 0)) return bad(f[1] + " must be above zero.");
      r[f[0]] = +x;
      continue;
    }
    if (f[2] == "file") {
      const [nm, sz] = x.split("|");
      if (!/\.(pdf|png|jpe?g|docx|xlsx)$/i.test(nm))
        return bad("Allowed files: PDF, PNG, JPG, DOCX, XLSX.");
      if (+sz > 5242880) return bad("File is over 5 MB.");
    }
    if (f[2] == "P" && !mine([{ project: x }]).length)
      return bad("Choose one of your projects.");
    if (
      f[2] == "K" &&
      !(c.taskAny && x == "general") &&
      !D.tasks.some((t) => t.id == x && t.project == v.project)
    )
      return bad("Choose a task that belongs to the selected project.");
    if (f[2] == "C" && !contractorOpts().some((o) => o[0] == x))
      return bad("Choose a contractor from the list.");
    r[f[0]] = x;
  }
  r.id = ids();
  r.by = me.role;
  r.status = c.st;
  D.g[k].unshift(r);
  log(c.t + " added", String(r[c.f[1][0]]).split("|")[0]);
  draw();
};
A.gs = function (a) {
  const [k, id, s] = a.split("|"),
    c = G[k],
    r = D.g[k].find((x) => x.id == id);
  if (
    !r ||
    !c.act.some((x) => x[1] == s && x[0].includes(me.role)) ||
    (c.f.some((f) => f[2] == "P") && !mine([r]).length)
  ) {
    log("Access denied", k + " " + id);
    return draw();
  }
  r.status = s;
  log(c.t + " " + s, String(id));
  draw();
};
const os = A.stk;
A.stk = function (a) {
  const [i, d] = a.split("|"),
    r = D.materials[i],
    q = r.qty;
  D.g.stock.unshift({
    id: ids(),
    project: r.project,
    type: d > 0 ? "Stock in" : "Stock out",
    item: r.item,
    qty: 50,
    by: me.role,
    status: "Recorded",
  });
  os(a);
};
const vm = VIEWS.materials;
VIEWS.materials = () =>
  (can2("matEdit")
    ? fm(
      "Update material information",
      [
        [
          "i",
          "Material",
          mine(D.materials).map((a) => [
            D.materials.indexOf(a),
            a.item + " (" + pn(a.project) + ")",
          ]),
        ],
        [
          "min",
          "Reorder level",
          null,
          'type="number" min="0" title="Reorder level"',
        ],
        ["unit", "Unit"],
      ],
      "minfo",
      "Update",
    )
    : "") + vm();
A.minfo = (_, v) => {
  if (!g("matEdit")) return;
  const r = D.materials[v.i];
  if (!r || !mine([r]).length || !(+v.min >= 0) || v.min == "")
    return bad("Choose a material and a reorder level.");
  r.min = +v.min;
  if (v.unit.trim()) r.unit = v.unit.trim();
  log("Material updated", r.item);
  draw();
};
const ve = VIEWS.equipment;
VIEWS.equipment = () =>
  (can2("equipReg")
    ? fm(
      "Register equipment",
      [
        ["project", "Project", projOpts()],
        ["name", "Equipment name"],
      ],
      "ereg",
      "Register",
    ) +
    fm(
      "Update equipment",
      [
        ["name", "Equipment", mine(D.equipment).map((e) => e.name)],
        [
          "status",
          "Status",
          ["Available", "In use", "Maintenance", "Reserved"],
        ],
        ["project", "Assign to project", projOpts()],
      ],
      "eupd",
      "Update",
    )
    : "") + ve();
A.ereg = (_, v) => {
  if (!g("equipReg")) return;
  if (!v.name.trim() || !mine([{ project: v.project }]).length)
    return bad("Enter a name and choose one of your projects.");
  D.equipment.push({
    project: v.project,
    name: v.name.trim(),
    status: "Available",
    due: "-",
  });
  log("Equipment registered", v.name);
  draw();
};
A.eupd = (_, v) => {
  if (!g("equipReg")) return;
  const e = D.equipment.find((x) => x.name == v.name);
  if (!e || !mine([e]).length || !mine([{ project: v.project }]).length)
    return bad("Choose your equipment and project.");
  e.status = v.status;
  e.project = v.project;
  log("Equipment updated", e.name + " " + e.status);
  draw();
};
const vp = VIEWS.projects;
VIEWS.projects = () =>
  page != "projects"
    ? vp()
    : (can2("projNew")
      ? fm(
        "Create a project",
        [
          ["name", "Project name"],
          ["site", "Site"],
          [
            "bud",
            "Budget (PHP millions)",
            null,
            'type="number" min="1" step="0.1" title="Budget in millions"',
          ],
        ],
        "pnew",
        "Create project",
      ) +
      fm(
        "Assign a project manager",
        [
          ["project", "Project", projOpts()],
          [
            "user",
            "Manager",
            teamOpts("pm"),
          ],
        ],
        "pmgr",
        "Assign",
      ) +
      fm(
        "Delete a project",
        [["project", "Project", projOpts()]],
        "pdel",
        "Delete project",
      )
      : "") +
    (can2("projUpd")
      ? fm(
        "Update project information",
        [
          ["project", "Project", projOpts()],
          [
            "status",
            "Status",
            ["Planning", "In progress", "On hold", "Completed"],
          ],
          [
            "pct",
            "Progress %",
            null,
            'type="number" min="0" max="100" title="Progress percent"',
          ],
        ],
        "pupd",
        "Save changes",
      )
      : "") +
    vp();
A.pnew = (_, v) => {
  if (!g("projNew")) return;
  if (!v.name.trim() || !v.site.trim() || !(+v.bud > 0))
    return bad("Enter a name, a site and a budget.");
  D.projects.push({
    id: "P" + ids(),
    name: v.name.trim(),
    site: v.site.trim(),
    status: "Planning",
    progress: 0,
    budget: "\u20b1" + (+v.bud).toFixed(1) + "M",
  });
  log("Project created", v.name);
  draw();
};
A.pdel = (_, v) => {
  if (!g("projNew")) return;
  const i = D.projects.findIndex((p) => p.id == v.project);
  if (i < 0) return bad("Choose a project.");
  if (ARM != v.project) {
    ARM = v.project;
    return bad("Select Delete project again to confirm.");
  }
  ARM = "";
  log("Project deleted", D.projects[i].name);
  D.projects.splice(i, 1);
  draw();
};
A.pupd = (_, v) => {
  if (!g("projUpd")) return;
  const p = D.projects.find((x) => x.id == v.project);
  if (
    !p ||
    !mine([p]).length ||
    v.pct === "" ||
    !(+v.pct >= 0 && +v.pct <= 100)
  )
    return bad("Choose a project and a progress from 0 to 100.");
  p.status = v.status;
  p.progress = +v.pct;
  log("Project updated", p.name);
  draw();
};
const openTasksOf = (u) =>
  D.tasks.filter(
    (t) =>
      t.pct < 100 &&
      (t.assignee
        ? t.assignee == u.id
        : (t.who == u.role || t.who == "all") &&
          (GLOBAL.includes(u.role) || (u.proj || []).includes(t.project))),
  );
VIEWS.staff = () => {
  const showTasks = ["admin", "pm"].includes(me.role),
    showMail = showTasks,
    people = (ACCOUNTS || []).filter((u) => u.status == "active" && u.role && u.role != "admin");
  return (
    '<p class="note">People on the projects you can see. New accounts appear here once the admin approves them and puts them on a project.</p>' +
    tbl(
      ["Name", ...(showMail ? ["Email"] : []), "Role", "Projects", ...(showTasks ? ["Open tasks"] : [])],
      people.map(
        (u) =>
          `<tr><td>${esc(u.name)}</td>${showMail ? `<td>${esc(u.email)}</td>` : ""}<td>${esc(ROLES[u.role])}</td><td>${GLOBAL.includes(u.role) ? "All" : (u.proj || []).length ? u.proj.map((p) => esc(pn(p))).join(", ") : "None yet"}</td>${showTasks ? `<td>${openTasksOf(u).length}</td>` : ""}</tr>`,
      ),
    )
  );
};
const bud = (p) => parseFloat(p.budget.replace(/[^\d.]/g, "")) * 1e6;
VIEWS.analytics = () => {
  const ro = me.role,
    ps = mine(D.projects),
    sm = (a, f) => a.filter(f).reduce((s, x) => s + x.amount, 0),
    sp = (id) =>
      sm(D.expenses, (e) => e.project == id && /Approved|Paid/.test(e.status));
  let h = "";
  if (["admin", "pm"].includes(ro))
    h +=
      '<h3 class="sec">Project performance</h3>' +
      tbl(
        ["Project", "Progress", "Tasks done", "Open incidents"],
        ps.map((p) => {
          const t = D.tasks.filter((x) => x.project == p.id);
          return `<tr><td>${esc(p.name)}</td><td>${pb(p.progress)}</td><td>${t.filter((x) => x.pct >= 100).length}/${t.length}</td><td>${D.incidents.filter((i) => i.project == p.id && i.status != "Closed").length}</td></tr>`;
        }),
      );
  if (["admin", "acc"].includes(ro))
    h +=
      '<h3 class="sec">Financial statement and budget comparison</h3>' +
      tbl(
        ["Project", "Budget", "Approved or paid", "Pending", "Budget used"],
        ps.map(
          (p) =>
            `<tr><td>${esc(p.name)}</td><td>${peso(bud(p))}</td><td>${peso(sp(p.id))}</td><td>${peso(sm(D.expenses, (e) => e.project == p.id && e.status == "Pending"))}</td><td>${pb(Math.min(100, Math.round((sp(p.id) / bud(p)) * 100)))}</td></tr>`,
        ),
      ) +
      `<p class="note">Ledger income ${peso(settledSum("Income"))}, expenditure ${peso(settledSum("Expenditure"))} (approved or paid items only).</p>`;
  if (["admin", "wh", "pm"].includes(ro))
    h +=
      '<h3 class="sec">Inventory report</h3>' +
      tbl(
        ["Material", "Project", "On hand", "Reorder level", "Stock"],
        mine(D.materials).map(
          (a) =>
            `<tr><td>${esc(a.item)}</td><td>${esc(pn(a.project))}</td><td>${a.qty} ${esc(a.unit)}</td><td>${a.min}</td><td>${a.qty < a.min ? '<span class="tag bad">Reorder</span>' : '<span class="tag ok">OK</span>'}</td></tr>`,
        ),
      );
  if (["admin", "eq", "pm"].includes(ro)) {
    const e = mine(D.equipment),
      u = e.filter((x) => x.status == "In use").length;
    h += `<h3 class="sec">Equipment utilization</h3><div class="panel">${pb(e.length ? Math.round((u / e.length) * 100) : 0)} of ${e.length} units in use</div>`;
  }
  return h;
};
const todo = () =>
  [
    can2("approveExp") && [
      "expenses",
      mine(D.expenses).filter((x) => x.status == "Pending").length,
      "expenses to approve",
    ],
    can2("approvePurch") && [
      "purchases",
      mine(D.purch).filter((x) => x.status == "Pending").length,
      "purchase requests to approve",
    ],
    can2("apprEquip") && [
      "equipment",
      mine(D.equipment).filter((x) => x.status == "Requested").length,
      "reservations to review",
    ],
    can2("updInc") && [
      "incidents",
      mine(D.incidents).filter((x) => x.status != "Closed").length,
      "incidents to follow up",
    ],
    !["admin", "pm"].includes(me.role) && [
      "tasks",
      mine(D.tasks).filter((t) => taskSeen(t) && t.pct < 100).length,
      "tasks in progress",
    ],
    me.role == "pm" && [
      "sitereports",
      mine(D.g.sitereports).filter((x) => x.status == "Submitted").length,
      "site reports to review",
    ],
  ].filter((x) => x && x[1]);
let ACT = null; 
const actRows = () =>
  ACT
    ? ACT.map((a) => [
        new Date(a.created_at).toLocaleString(),
        a.user_name || a.user_email,
        a.action,
        a.detail || "",
        a.created_at,
      ])
    : LOG;
const feed = () =>
  `<div class="panel" style="margin-top:1.2rem"><h3>Recent activity</h3><ul class="rl">${actRows()
    .filter((x) => me.role == "admin" || x[1] == me.name)
    .slice(0, 8)
    .map(
      (x) =>
        `<li><span><b>${esc(x[2])}</b> ${esc(x[3])}${me.role == "admin" ? ` <span class="note">· ${esc(x[1])}</span>` : ""}</span><span class="note" style="margin-left:auto;text-align:right">${esc(x[0])}</span></li>`,
    )
    .join("") ||
  '<li class="note">Nothing yet. Actions you take show up here.</li>'
  }</ul></div>`;
const vd = VIEWS.dash;
VIEWS.dash = () => {
  const t = todo(),
    h = new Date().getHours();
  return (
    `<div class="banner"><div><h3>Good ${h < 12 ? "morning" : h < 18 ? "afternoon" : "evening"}, ${esc(me.name.split(" ")[0])}</h3><p>${esc(ROLES[me.role])}. ${t.length ? "Here is what needs you today." : "You are all caught up."}</p><div class="chips">${t.map((x) => `<button class="chip" data-go="${x[0]}"><b>${x[1]}</b> ${x[2]}</button>`).join("")}</div></div>${document.querySelector(".hero svg").outerHTML}</div>` +
    vd() +
    feed()
  );
};
VIEWS.role = () => {
  const r = R[me.role];
  return `<div class="panel"><h3>${esc(ROLES[me.role])} (${esc(r[0])})</h3><p class="note">Each responsibility below has a working screen. Open your workspace:</p><div class="chips">${Object.keys(
    NAVS,
  )
    .filter((k) => can(k) && k != "role" && k != "dash")
    .map((k) => `<button class="chip" data-go="${k}">${NAVS[k][0]}</button>`)
    .join("")}</div><ul class="rl" style="margin-top:1rem">${r[1]
      .split("|")
      .map((x) => `<li class="y">${esc(x.replace(/^\+/, ""))}</li>`)
      .join(
        "",
      )}</ul>${r[2] ? `<p class="note"><b>Restriction:</b> ${esc(r[2])}</p>` : ""}${me.role == "admin" ? '<p class="note">System settings and permissions are view-only in the access matrix.</p>' : ""}</div>`;
};
const N2 = { ...NAVS };
Object.keys(NAVS).forEach((k) => delete NAVS[k]);
const gt = (k) => [G[k].t, G[k].v];
Object.assign(NAVS, {
  dash: N2.dash,
  projects: N2.projects,
  sched: gt("sched"),
  tasks: N2.tasks,
  sitereports: gt("sitereports"),
  materials: N2.materials,
  stock: gt("stock"),
  purchases: N2.purchases,
  equipment: N2.equipment,
  eqlog: gt("eqlog"),
  expenses: N2.expenses,
  bill: gt("bill"),
  ledger: gt("ledger"),
  incidents: N2.incidents,
  safety: gt("safety"),
  docs: gt("docs"),
  ann: gt("ann"),
  assign: gt("assign"),
  cont: gt("cont"),
  staff: ["Staff", ["admin", "pm", "eng"]],
  analytics: ["Reports", ["admin", "pm", "acc", "wh", "eq"]],
  role: N2.role,
  users: N2.users,
  audit: N2.audit,
  matrix: N2.matrix,
});
Object.keys(G).forEach((k) => (VIEWS[k] = gview(k)));
IC.bill = IC.ledger = IC.expenses;
const FB = ic(
  '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',
);
Object.keys(NAVS).forEach((k) => (IC[k] = IC[k] || FB));
const toast = (t, b) => {
  let c = $("toasts");
  if (!c) {
    document.body.insertAdjacentHTML(
      "beforeend",
      '<div id="toasts" aria-live="polite"></div>',
    );
    c = $("toasts");
  }
  const e = document.createElement("div");
  e.className = "toast" + (b ? " bad" : "");
  e.textContent = t;
  c.appendChild(e);
  setTimeout(() => e.remove(), 3200);
};
const d1 = draw;
let lp = "",
  ln = LOG.length;
draw = function () {
  d1();
  const nw = page != lp;
  lp = page;
  document.querySelectorAll("[data-a]").forEach(
    (b) =>
    (b.onclick = () => {
      const s = b.dataset.a,
        i = s.indexOf(":"),
        v = {},
        p = b.closest(".fm");
      CUR = p;
      if (p)
        p.querySelectorAll("[name]").forEach(
          (x) =>
          (v[x.name] =
            x.type == "file"
              ? x.files[0]
                ? x.files[0].name + "|" + x.files[0].size
                : ""
              : x.value),
        );
      const name = s.slice(0, i),
        arg = s.slice(i + 1),
        run = () => {
          CUR = p;
          A[name](arg, v);
        };
      if (p && CONFIRM.includes(name))
        askConfirm(p, b).then((ok) => ok && run());
      else run();
    }),
  );
  document.querySelectorAll("[data-go]").forEach(
    (b) =>
    (b.onclick = () => {
      page = b.dataset.go;
      q = f = "";
      draw();
    }),
  );
  if (!$("th")) {
    $("out").insertAdjacentHTML(
      "beforebegin",
      '<button class="btn alt" id="th" aria-label="Toggle dark mode">Theme</button>',
    );
    $("th").onclick = () => {
      const r = document.documentElement;
      r.dataset.theme = r.dataset.theme == "dark" ? "light" : "dark";
    };
  }
  if (nw) {
    const vw = $("view");
    vw.classList.remove("enter");
    void vw.offsetWidth;
    vw.classList.add("enter");
    if (!matchMedia("(prefers-reduced-motion:reduce)").matches)
      document.querySelectorAll(".kpi strong").forEach((el) => {
        const n = +el.textContent;
        if (!n) return;
        const t0 = performance.now(),
          tick = (t) => {
            const p = Math.min(1, (t - t0) / 600);
            el.textContent = Math.round(n * p);
            if (p < 1) requestAnimationFrame(tick);
          };
        requestAnimationFrame(tick);
      });
  }
  if (LOG.length > ln) {
    const l = LOG[0];
    ln = LOG.length;
    if (!/^(Login|Logout)$/.test(l[2]))
      toast(l[2] + ": " + l[3], /denied/i.test(l[2]));
  }
};
CAPS.forEach((c) => {
  if (!c.r.includes("admin")) c.r.push("admin");
});
Object.values(G).forEach((c) => {
  if (c.c && !c.c.includes("admin")) c.c.push("admin");
  c.act.forEach((a) => {
    if (!a[0].includes("admin")) a[0].push("admin");
  });
  if (c.tr) c.tr.admin = [...new Set(Object.values(c.tr).flat())];
});
const GR = [
  [
    "Projects",
    ["projects", "sched", "tasks", "assign", "cont", "staff", "ann"],
  ],
  ["Site and safety", ["sitereports", "incidents", "safety", "docs"]],
  ["Inventory", ["materials", "stock", "purchases", "equipment", "eqlog"]],
  ["Finance", ["expenses", "bill", "ledger", "analytics"]],
  ["Administration", ["users", "audit", "matrix"]],
];
let OP = {};
const buildNav = () => {
  const it = (k) =>
    `<button data-p="${k}" class="${k == page ? "on" : ""}">${IC[k]}${NAVS[k][0]}</button>`;
  let h =
    `<b class="brand"><img src="assets/logo.jpg" alt="BuildTrack" /></b>` +
    it("dash") +
    it("role") +
    it("profile");
  GR.forEach(([n, ks]) => {
    ks = ks.filter(can);
    if (!ks.length) return;
    if (ks.length == 1) {
      h += it(ks[0]);
      return;
    }
    const o = n in OP ? OP[n] : ks.includes(page);
    h += `<button class="grp" data-g="${n}" aria-expanded="${o}">${n}</button><div class="sub${o ? "" : " shut"}">${ks.map((k) => it(k)).join("")}</div>`;
  });
  $("nav").innerHTML = h;
  $("nav")
    .querySelectorAll("[data-p]")
    .forEach(
      (b) =>
      (b.onclick = () => {
        page = b.dataset.p;
        q = f = "";
        OP = {};
        draw();
      }),
    );
  $("nav")
    .querySelectorAll("[data-g]")
    .forEach(
      (b) =>
      (b.onclick = () => {
        const n = b.dataset.g;
        OP[n] = b.getAttribute("aria-expanded") != "true";
        buildNav();
      }),
    );
};
const d2 = draw;
draw = function () {
  d2();
  buildNav();
};
(() => {
  const h = document.querySelector(".hero");
  for (let i = 0; i < 16; i++) {
    const s = document.createElement("i"),
      z = 4 + Math.random() * 8;
    s.className = "sp";
    s.style.cssText = `left:${Math.random() * 100}%;width:${z}px;height:${z}px;animation-duration:${5 + Math.random() * 7}s;animation-delay:${Math.random() * 6}s`;
    h.appendChild(s);
  }
  document.addEventListener("pointermove", (e) => {
    const el = e.target.closest && e.target.closest(".panel,.proj,.kpi");
    if (el) {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", e.clientX - r.left + "px");
      el.style.setProperty("--my", e.clientY - r.top + "px");
    }
  });
})();
const d3 = draw;
let lp3 = "";
draw = function () {
  d3();
  const t =
    mine(D.projects)
      .map((p) => p.name + " " + p.progress + "% " + p.status)
      .join("   /   ") + "   /   ";
  let tk = $("tick");
  if (!tk) {
    document
      .querySelector("main")
      .insertAdjacentHTML(
        "afterbegin",
        '<div id="tick" aria-hidden="true"><div></div></div>',
      );
    tk = $("tick");
  }
  if (tk.dataset.t != t) {
    tk.dataset.t = t;
    tk.firstChild.innerHTML =
      "<span>" + esc(t) + "</span><span>" + esc(t) + "</span>";
  }
  document
    .querySelectorAll("#view tbody tr,#view .kpi,#view .proj,#view .panel")
    .forEach((e, i) => e.style.setProperty("--i", Math.min(i, 14)));
  if (page != lp3) {
    lp3 = page;
    setTimeout(() => $("view").classList.remove("enter"), 1100);
  }
};

const card = document.querySelector(".card");
const eye = (i) => {
  const w = document.createElement("div");
  w.className = "pwb";
  i.replaceWith(w);
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = "Show";
  b.setAttribute("aria-pressed", "false");
  b.setAttribute("aria-label", "Show password");
  b.onclick = () => {
    const s = i.type == "password";
    i.type = s ? "text" : "password";
    b.textContent = s ? "Hide" : "Show";
    b.setAttribute("aria-pressed", s);
  };
  w.append(i, b);
};
eye($("p"));

let ACCOUNTS = null;
const accRows = () => ACCOUNTS || [];
const statusLabel = (a) =>
  a.status == "active" ? "Active" : a.status == "pending" ? "Pending" : "Unconfirmed";
VIEWS.users = () => {
  const all = accRows(),
    rows = all.filter(
      (a) =>
        [a.name, a.email, ROLES[a.role] || ""].join(" ").toLowerCase().includes(q.toLowerCase()) &&
        (!FIL.type || a.role == FIL.type) &&
        (!f || statusLabel(a) == f),
    ),
    people = all.filter((a) => a.status == "active" && a.role && !GLOBAL.includes(a.role)),
    who = people.length
      ? people.map((a) => [a.id, a.name + " (" + ROLES[a.role] + ")"])
      : [["", "No approved team members yet"]],
    n = (s) => all.filter((a) => statusLabel(a) == s).length,
    statuses = ["Active", "Pending", "Unconfirmed"];
  return (
    '<p class="note">Everyone who signs up appears here. Approve them in the panel above, then put them on projects. Select a person to see what they are doing in the system.</p>' +
    `<div class="kpis"><div class="kpi"><span>All accounts</span><strong>${all.length}</strong></div><div class="kpi"><span>Active</span><strong>${n("Active")}</strong></div><div class="kpi"><span>Waiting for approval</span><strong>${n("Pending")}</strong></div><div class="kpi"><span>Email not confirmed</span><strong>${n("Unconfirmed")}</strong></div></div>` +
    fm("Assign a person to a project", [["user", "Person", who], ["project", "Project", projOpts()]], "grant", "Assign") +
    fm("Remove a person from a project", [["user", "Person", who], ["project", "Project", projOpts()]], "revoke", "Remove") +
    `<div class="tools"><input id="s" placeholder="Search name or email" aria-label="Search" value="${esc(q)}"><select id="f" aria-label="Filter by status"><option value="">Status: all</option>${statuses.map((o) => `<option ${o == f ? "selected" : ""}>${o}</option>`).join("")}</select>${pick("type", "Role", Object.entries(ROLES), FIL.type)}${clearBtn()}</div>` +
    tbl(
      ["Name", "Email", "Role", "Status", "Projects", "Last sign-in"],
      rows.map(
        (a) =>
          `<tr data-user="${esc(a.id)}"><td>${esc(a.name)}</td><td>${esc(a.email || "")}</td><td>${esc(ROLES[a.role] || (a.requested ? "Asked for " + ROLES[a.requested] : "No role yet"))}</td><td>${T(statusLabel(a))}</td><td>${a.status != "active" ? "\u2014" : GLOBAL.includes(a.role) ? "All" : (a.proj || []).length ? a.proj.map((p) => esc(pn(p))).join(", ") : "None yet"}</td><td>${a.last ? esc(new Date(a.last).toLocaleString()) : ""}</td></tr>`,
      ),
    )
  );
};


NAVS.profile = ["My profile", ALL];
IC.profile = ic(
  '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="11" r="2.5"/><path d="M14 9h4M14 13h4M6 17c.5-2 5.5-2 6 0"/>',
);
const ini = (u) =>
  u.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2);
let PW = null; 
const pwForm = () =>
  PW
    ? fm(
        "Confirm password change",
        [
          [
            "code",
            "Code from your email",
            null,
            'inputmode="numeric" maxlength="10" autocomplete="one-time-code"',
          ],
        ],
        "pwdv",
        "Verify and change password",
      ) +
      `<p class="note">We sent a code to ${esc(me.email)}. ${btn("pwdx:", "Cancel")}</p>`
    : fm(
        "Change password",
        [
          ["cur", "Current password", null, 'type="password" autocomplete="current-password"'],
          ["n1", "New password", null, 'type="password" autocomplete="new-password"'],
          ["n2", "Confirm new password", null, 'type="password" autocomplete="new-password"'],
        ],
        "pwd",
        "Send verification code",
      );
VIEWS.profile = () =>
  `<div class="grid2"><div class="panel"><h3>Your profile</h3><div class="pr"><span class="avl" style="${me.pic ? `background-image:url(${me.pic})` : ""}">${me.pic ? "" : esc(ini(me))}</span><div><strong>${esc(me.name)}</strong><div class="note" style="margin:0">${esc(ROLES[me.role])}</div><div class="note" style="margin:0">${esc(me.email || "No email on file")}</div><div class="note" style="margin:0">${me.proj.length ? "Projects: " + me.proj.map((p) => esc(pn(p))).join(", ") : GLOBAL.includes(me.role) ? "Access to all projects" : "No projects assigned yet"}</div></div></div>${me.pic ? btn("rmpic:", "Remove picture") : ""}</div>${fm("Profile picture", [["pic", "Picture", null, 'type="file" accept="image/png,image/jpeg,image/webp" title="Profile picture"']], "pic", "Upload picture")}${pwForm()}</div><p class="note">Pictures must be PNG, JPG or WEBP and up to 2 MB. Passwords need 12 or more characters with upper and lower case letters, a number and a symbol, and cannot be a password you have used before. A code is emailed to you to confirm every change.</p>`;
A.pic = () => {
  const fi = CUR && CUR.querySelector("input[type=file]"),
    fl = fi && fi.files[0];
  if (!fl) return bad("Choose a picture first.");
  if (
    !/^image\/(png|jpeg|webp)$/.test(fl.type) ||
    !/\.(png|jpe?g|webp)$/i.test(fl.name)
  )
    return bad("Use a PNG, JPG or WEBP image.");
  if (fl.size > 2097152) return bad("The picture is over 2 MB.");
  const r = new FileReader();
  r.onload = () => {
    if (typeof r.result !== "string" || !r.result.startsWith("data:image/"))
      return;
    me.pic = r.result;
    try {
      localStorage.setItem("bt_pic_" + me.uid, r.result);
    } catch (e) {}
    log("Profile picture updated", "");
    draw();
  };
  r.readAsDataURL(fl);
};
A.rmpic = () => {
  delete me.pic;
  try {
    localStorage.removeItem("bt_pic_" + me.uid);
  } catch (e) {}
  log("Profile picture removed", "");
  draw();
};
A.pwd = async (_, v) => {
  const n = v.n1;
  if (
    n.length < 12 ||
    !/[a-z]/.test(n) ||
    !/[A-Z]/.test(n) ||
    !/\d/.test(n) ||
    !/[^A-Za-z0-9]/.test(n)
  )
    return bad(
      "New password needs 12 or more characters with upper and lower case letters, a number and a symbol.",
    );
  if (n !== v.n2) return bad("The new passwords do not match.");

  const check = await sb.auth.signInWithPassword({
    email: me.email,
    password: v.cur,
  });
  if (check.error) return bad("Your current password is incorrect.");
  const { error } = await sb.auth.updateUser({ password: n });
  if (error) return bad(error.message);
  log("Password changed", "");
  draw();
  toast("Password changed.");
};
const d5 = draw;
draw = function () {
  d5();
  const av = $("av");
  av.removeAttribute("aria-hidden");
  av.setAttribute("role", "button");
  av.tabIndex = 0;
  av.title = "My profile";
  av.style.cursor = "pointer";
  if (me.pic) {
    av.style.backgroundImage = `url(${me.pic})`;
    av.textContent = "";
  } else av.style.backgroundImage = "";
  av.onclick = () => {
    page = "profile";
    q = f = "";
    OP = {};
    draw();
  };
  av.onkeydown = (e) => {
    if (e.key == "Enter") av.onclick();
  };
  document.querySelectorAll("#view input[type=password]").forEach(eye);
};


const XL =
  "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js",
  MM =
    "https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js",
  DP = "https://cdn.jsdelivr.net/npm/dompurify@3.5.0/dist/purify.min.js";
const browserDownload = {
  save: async ({ filename, data }) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data]));
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
};
const lib = (src, test) =>
  new Promise((ok, no) => {
    if (test()) {
      ok();
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.onload = ok;
    s.onerror = () => no(new Error("load"));
    document.head.appendChild(s);
  });
CAPS.push({
  k: "finExport",
  l: "Download financial statements (Excel)",
  r: ["admin", "acc"],
});
const gn1 = A.gn;
const mimeOf = (n) =>
  ({
    pdf: "application/pdf",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  })[String(n).split(".").pop().toLowerCase()] || "application/octet-stream";

async function uploadFile(r, file) {
  if (typeof sb === "undefined" || !sb || !me) return;
  const path =
    (me.uid || "user") + "/" + Date.now() + "-" + file.name.replace(/[^\w.\-]+/g, "_");
  const { error } = await sb.storage
    .from("documents")
    .upload(path, file, { contentType: mimeOf(file.name), upsert: false });
  if (error)
    return toast(
      "The file could not be stored (" +
        error.message +
        "). Run sql/updates.sql in Supabase, then upload it again.",
      true,
    );
  r.path = path;
}
A.gn = async function (a, v) {
  const k = a.replace(/:$/, ""),
    n = (D.g[k] || []).length,
    fl = CUR && CUR.querySelector("input[type=file]"),
    file = fl && fl.files[0];
  gn1(a, v);
  const r = D.g[k] && D.g[k].length > n ? D.g[k][0] : null;
  if (r) {
    r.at = new Date().toLocaleString();
    r.ts = new Date().toISOString();
    r.byName = me.name;
    r.byEmail = me.email;
    if (file) {
      r.blob = file;
      await uploadFile(r, file);
    }
  }
};
document.body.insertAdjacentHTML(
  "beforeend",
  '<div id="dm" role="dialog" aria-modal="true" aria-labelledby="dt"><div class="box"></div></div>',
);
let lastTr = null;
let dmUrls = [];
const closeDM = () => {
  dmUrls.forEach((u) => URL.revokeObjectURL(u));
  dmUrls = [];
  $("dm").classList.remove("on");
  if (lastTr) lastTr.focus();
};
$("dm").addEventListener("click", (e) => {
  if (e.target == $("dm")) closeDM();
});
document.addEventListener("keydown", (e) => {
  if (e.key == "Escape" && $("dm").classList.contains("on")) closeDM();
});
const showDoc = async (blob, el) => {
  el.textContent = "Opening document...";
  try {
    await Promise.all([
      lib(MM, () => window.mammoth),
      lib(DP, () => window.DOMPurify),
    ]);
    const r = await mammoth.convertToHtml({
      arrayBuffer: await blob.arrayBuffer(),
    }),
      clean = DOMPurify.sanitize(r.value, {
        FORBID_TAGS: ["style", "form", "input", "button", "textarea", "select"],
        FORBID_ATTR: ["style"],
      });
    el.textContent = "";
    const h = document.createElement("div");
    h.style.cssText =
      "contain:paint;overflow:auto;max-height:55vh;border:1px solid var(--line)";
    el.appendChild(h);
    h.attachShadow({ mode: "open" }).innerHTML =
      '<style>.d{background:#fff;color:#111;padding:1.2rem 1.4rem;font:15px/1.6 Georgia,serif}img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #999;padding:4px 6px}a{color:#0645ad}</style><div class="d">' +
      clean +
      "</div>";
  } catch (e) {
    el.textContent =
      "This Word file could not be opened. It may be damaged or password-protected.";
  }
};
const fileInfo = (r) => {
  const [n, z] = String(r.file || "").split("|");
  return { name: n || "file", size: +z || 0 };
};
async function fileBlob(r) {
  if (r.blob) return r.blob;
  if (r.path && sb) {
    const { data, error } = await sb.storage.from("documents").download(r.path);
    if (error) throw error;
    return data;
  }
  return null;
}
const saveBlob = (blob, name) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
A.dl = async (id) => {
  const r = D.g.docs.find((x) => x.id == id);
  if (!r) return;
  const nm = fileInfo(r).name;
  try {
    const b = await fileBlob(r);
    if (!b) return toast("The original file is not stored for this entry.", true);
    saveBlob(new Blob([b], { type: mimeOf(nm) }), nm);
    log("Document downloaded", nm);
  } catch (e) {
    toast("The file could not be downloaded.", true);
  }
};
A.vw = (id) => {
  const tr = document.querySelector(`tr[data-rec="docs|${id}"]`);
  if (tr) openDetail(tr);
};
const showSheet = async (blob, el) => {
  el.textContent = "Opening spreadsheet...";
  try {
    await lib(XL, () => window.XLSX);
    const wb = XLSX.read(await blob.arrayBuffer(), { type: "array" });
    el.textContent = "";
    const box = document.createElement("div");
    box.style.cssText =
      "overflow:auto;max-height:55vh;border:1px solid var(--line)";
    wb.SheetNames.slice(0, 5).forEach((n) => {
      const rows = XLSX.utils
        .sheet_to_json(wb.Sheets[n], { header: 1, defval: "" })
        .slice(0, 200);
      box.insertAdjacentHTML(
        "beforeend",
        `<h4 style="margin:.6rem .6rem .3rem">${esc(n)}</h4><table>${rows
          .map((r) => "<tr>" + r.map((c) => `<td>${esc(c)}</td>`).join("") + "</tr>")
          .join("")}</table>`,
      );
    });
    el.appendChild(box);
  } catch (e) {
    el.textContent = "This Excel file could not be opened.";
  }
};

const previewDoc = async (r, el) => {
  const nm = fileInfo(r).name;
  el.innerHTML = '<p class="note">Loading file...</p>';
  let blob;
  try {
    blob = await fileBlob(r);
  } catch (e) {
    el.innerHTML = `<p class="note">The file could not be loaded: ${esc(e.message || e)}</p>`;
    return;
  }
  if (!blob) {
    el.innerHTML =
      '<p class="note">The original file is not stored for this entry.</p>';
    return;
  }
  blob = new Blob([blob], { type: mimeOf(nm) });
  const url = URL.createObjectURL(blob);
  dmUrls.push(url);
  const ext = nm.split(".").pop().toLowerCase(),
    viewable = ["pdf", "png", "jpg", "jpeg", "webp"].includes(ext);
  el.innerHTML = `<div class="dact"><a class="btn sm" href="${url}" download="${esc(nm)}">Download</a>${
    viewable
      ? `<a class="btn alt sm" href="${url}" target="_blank" rel="noopener">Open in new tab</a>`
      : ""
  }</div><div id="dpv"></div>`;
  const box = $("dpv");
  if (ext == "pdf")
    box.innerHTML = `<iframe title="${esc(nm)}" src="${url}" style="width:100%;height:60vh;border:1px solid var(--line)"></iframe>`;
  else if (viewable) {
    const im = document.createElement("img");
    im.src = url;
    im.alt = nm;
    im.style.maxWidth = "100%";
    box.appendChild(im);
  } else if (ext == "docx") await showDoc(blob, box);
  else if (ext == "xlsx") await showSheet(blob, box);
};
const showDM = (html) => {
  $("dm").firstChild.innerHTML = html;
  $("dc").onclick = closeDM;
  $("dm").classList.add("on");
  $("dc").focus();
};
const dmHead = (t) =>
  `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;gap:1rem"><h3 id="dt">${esc(t)}</h3><button class="btn alt sm" id="dc" type="button">Close</button></div>`;
const openDetail = (tr) => {
  lastTr = tr;
  if (tr.dataset.user && typeof openUser == "function")
    return openUser(tr.dataset.user);
  let title,
    items,
    r = null,
    k = null;
  const rec = tr.dataset.rec;
  if (rec) {
    const p = rec.split("|");
    k = p[0];
    r = D.g[k].find((x) => x.id == p[1]);
    if (!r) return;
    const c = G[k];
    if (k == "ann") {
      showDM(
        dmHead("Announcement") +
          `<h4 class="annh">${esc(r.subject || "Announcement")}</h4><dl class="annm"><dt>Posted by</dt><dd>${esc(whoName(r))}${r.byName ? " (" + esc(ROLES[r.by]) + ")" : ""}</dd><dt>Date and time</dt><dd>${esc(when(r) || "Not recorded")}</dd><dt>Project</dt><dd>${esc(pn(r.project))}</dd></dl><h4 class="annl">Description</h4><div class="annbody">${esc(r.msg || "")}</div>${canDelAnn(r) ? `<div style="margin-top:1rem">${btnD("adel:" + r.id, "Delete announcement")}</div>` : ""}`,
      );
      const del = $("dm").querySelector('[data-a^="adel:"]');
      if (del) del.onclick = () => A.adel(String(r.id));
      return;
    }
    title = c.t + " details";
    items = c.f.map((f) => [f[1], cellText(f, r)]);
    items.push(["Filed by", whoName(r) + (r.byName ? " (" + ROLES[r.by] + ")" : "")], ["Status", r.status]);
    if (when(r)) items.push(["Filed on", when(r)]);
    if (r.editedAt)
      items.push(["Last edited", new Date(r.editedAt).toLocaleString() + (r.editedBy ? " by " + r.editedBy : "")]);
  } else {
    const th = [...tr.closest("table").querySelectorAll("thead th")].map((t) =>
      t.textContent.trim(),
    );
    title = NAVS[page][0] + " details";
    const full = pageRows().find(
      (x) =>
        tr.children[0] &&
        [x.id, x.name, x.item, x.title].some(
          (v) => v && String(v) == tr.children[0].textContent.trim(),
        ),
    );
    items = [...tr.children]
      .map((c, i) => [th[i], c.textContent.trim()])
      .filter((x) => x[0] && x[1]);
    if (full && full.desc)
      items = items.map((x) => (x[0] == "Description" ? [x[0], full.desc] : x));
    if (full && when(full)) items.push(["Created", when(full)]);
    if (full && full.byName) items.push(["Created by", full.byName]);
    if (full && full.editedAt)
      items.push(["Last edited", new Date(full.editedAt).toLocaleString() + (full.editedBy ? " by " + full.editedBy : "")]);
  }
  showDM(
    dmHead(title) +
      `<dl>${items.map((x) => `<dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd>`).join("")}</dl><div id="dp" style="margin-top:1rem"></div>`,
  );
  if (k == "docs") previewDoc(r, $("dp"));
};
const va = VIEWS.analytics;
VIEWS.analytics = () =>
  (can2("finExport")
    ? `<div class="panel" style="margin-bottom:1rem;display:flex;gap:1rem;align-items:center;flex-wrap:wrap;justify-content:space-between"><div><h3 style="margin:0">Financial statements</h3><div class="note" style="margin:0">Budget comparison, expenses, billing and ledger in one Excel workbook.</div></div>${btn("xl:", "Download Excel (.xlsx)")}</div>`
    : "") + va();
A.xl = async () => {
  if (!g("finExport")) return;
  try {
    await lib(XL, () => window.XLSX);
  } catch (e) {
    return toast("Could not load the Excel library.", true);
  }
  const ps = mine(D.projects),
    sm = (a, f) => a.filter(f).reduce((s, x) => s + x.amount, 0),
    L = "ABCDEF",
    rows = ps.map((p) => {
      const a = sm(
        D.expenses,
        (e) => e.project == p.id && /Approved|Paid/.test(e.status),
      );
      return [
        p.name,
        bud(p),
        a,
        sm(D.expenses, (e) => e.project == p.id && e.status == "Pending"),
        a / bud(p),
        bud(p) - a,
      ];
    }),
    n = rows.length + 1,
    sum = (c) => rows.reduce((s, r) => s + r[c], 0),
    tot = (c) => ({ t: "n", v: sum(c), f: `SUM(${L[c]}2:${L[c]}${n})` }),
    b = [
      [
        "Project",
        "Budget (PHP)",
        "Approved or paid",
        "Pending",
        "Budget used",
        "Remaining",
      ],
      ...rows,
      [
        "Total",
        tot(1),
        tot(2),
        tot(3),
        {
          t: "n",
          v: sum(1) ? sum(2) / sum(1) : 0,
          f: `IF(B${n + 1}=0,0,C${n + 1}/B${n + 1})`,
        },
        tot(5),
      ],
    ],
    sh = (r, w) => {
      const s = XLSX.utils.aoa_to_sheet(r);
      Object.keys(s).forEach((k) => {
        if (k[0] != "!" && s[k].t == "n")
          s[k].z = /^E/.test(k) && w ? "0.0%" : "#,##0.00";
      });
      s["!cols"] = r[0].map(() => ({ wch: 26 }));
      return s;
    },
    wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sh(b, 1), "Budget vs actual");
  XLSX.utils.book_append_sheet(
    wb,
    sh([
      [
        "ID",
        "Project",
        "Description",
        "Amount (PHP)",
        "Status",
        "Requested by",
      ],
      ...mine(D.expenses).map((e) => [
        e.id,
        pn(e.project),
        e.desc,
        e.amount,
        e.status,
        ROLES[e.by],
      ]),
    ]),
    "Expenses",
  );
  XLSX.utils.book_append_sheet(
    wb,
    sh([
      ["Project", "Type", "Description", "Amount (PHP)", "Status", "Filed by"],
      ...D.g.bill.map((x) => [
        pn(x.project),
        x.type,
        x.desc,
        x.amount,
        x.status,
        ROLES[x.by],
      ]),
    ]),
    "Billing",
  );
  XLSX.utils.book_append_sheet(
    wb,
    sh([
      ["Project", "Source", "Reference", "Type", "Description", "Amount (PHP)", "Status"],
      ...D.g.ledger.map((x) => [pn(x.project), x.source, x.ref, x.type, x.desc, x.amount, x.status]),
    ]),
    "Ledger",
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ["BuildTrack financial statements"],
      ["Prepared by", me.name],
      ["Date", new Date().toLocaleString()],
    ]),
    "Info",
  );
  const dl = window.claude ? await claude.use("downloads") : browserDownload;
  if (!dl) return toast("Downloads are not available in this view.", true);
  try {
    await dl.save({
      filename:
        "BuildTrack-financial-statements-" +
        new Date().toISOString().slice(0, 10) +
        ".xlsx",
      data: XLSX.write(wb, { bookType: "xlsx", type: "array" }),
    });
    log("Financial statements exported", "Excel");
    draw();
  } catch (e) {
    if (!e || e.code != "declined") toast("The file could not be saved.", true);
  }
};
const d6 = draw;
draw = function () {
  d6();
  if (page != "matrix")
    document.querySelectorAll("#view tbody tr").forEach((tr) => {
      if (tr.children.length < 2 || tr.querySelector("[colspan]")) return;
      tr.classList.add("clk");
      tr.tabIndex = 0;
      tr.title = "Select to read details";
      tr.onclick = (e) => {
        if (!e.target.closest("button")) openDetail(tr);
      };
      tr.onkeydown = (e) => {
        if (e.key == "Enter" && e.target == tr) openDetail(tr);
      };
    });
  if (page == "analytics" && can2("finExport"))
    lib(XL, () => window.XLSX).catch(() => 0);
};

const smx = (a, f) => a.filter(f).reduce((s, x) => s + x.amount, 0);
const shx = (r, w) => {
  const s = XLSX.utils.aoa_to_sheet(r);
  Object.keys(s).forEach((k) => {
    if (k[0] != "!" && s[k].t == "n")
      s[k].z = /^E/.test(k) && w ? "0.0%" : "#,##0.00";
  });
  s["!cols"] = r[0].map(() => ({ wch: 26 }));
  return s;
};
const FR = {
  budget: [
    "Budget vs actual",
    () => {
      const ps = mine(D.projects),
        L = "ABCDEF",
        rows = ps.map((p) => {
          const a = smx(
            D.expenses,
            (e) => e.project == p.id && /Approved|Paid/.test(e.status),
          );
          return [
            p.name,
            bud(p),
            a,
            smx(D.expenses, (e) => e.project == p.id && e.status == "Pending"),
            a / bud(p),
            bud(p) - a,
          ];
        }),
        n = rows.length + 1,
        sm = (c) => rows.reduce((s, r) => s + r[c], 0),
        tot = (c) => ({ t: "n", v: sm(c), f: `SUM(${L[c]}2:${L[c]}${n})` });
      return shx(
        [
          [
            "Project",
            "Budget (PHP)",
            "Approved or paid",
            "Pending",
            "Budget used",
            "Remaining",
          ],
          ...rows,
          [
            "Total",
            tot(1),
            tot(2),
            tot(3),
            {
              t: "n",
              v: sm(1) ? sm(2) / sm(1) : 0,
              f: `IF(B${n + 1}=0,0,C${n + 1}/B${n + 1})`,
            },
            tot(5),
          ],
        ],
        1,
      );
    },
  ],
  exp: [
    "Expenses",
    () =>
      shx([
        [
          "ID",
          "Project",
          "Description",
          "Amount (PHP)",
          "Status",
          "Requested by",
        ],
        ...mine(D.expenses).map((e) => [
          e.id,
          pn(e.project),
          e.desc,
          e.amount,
          e.status,
          ROLES[e.by],
        ]),
      ]),
  ],
  bill: [
    "Billing",
    () =>
      shx([
        [
          "Project",
          "Type",
          "Description",
          "Amount (PHP)",
          "Status",
          "Filed by",
        ],
        ...D.g.bill.map((x) => [
          pn(x.project),
          x.type,
          x.desc,
          x.amount,
          x.status,
          ROLES[x.by],
        ]),
      ]),
  ],
  ledger: [
    "Ledger",
    () =>
      shx([
        ["Project", "Source", "Reference", "Type", "Description", "Amount (PHP)", "Status"],
        ...D.g.ledger.map((x) => [pn(x.project), x.source, x.ref, x.type, x.desc, x.amount, x.status]),
      ]),
  ],
};
A.xl = async (a) => {
  if (!g("finExport")) return;
  try {
    await lib(XL, () => window.XLSX);
  } catch (e) {
    return toast("Could not load the Excel library.", true);
  }
  const keys = FR[a] ? [a] : Object.keys(FR),
    wb = XLSX.utils.book_new();
  keys.forEach((k) => XLSX.utils.book_append_sheet(wb, FR[k][1](), FR[k][0]));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ["BuildTrack financial report"],
      ["Prepared by", me.name],
      ["Date", new Date().toLocaleString()],
    ]),
    "Info",
  );
  const dl = window.claude ? await claude.use("downloads") : browserDownload;
  if (!dl) return toast("Downloads are not available in this view.", true);
  const nm =
    keys.length == 1
      ? FR[a][0].toLowerCase().replace(/\W+/g, "-")
      : "financial-statements";
  try {
    await dl.save({
      filename:
        "BuildTrack-" +
        nm +
        "-" +
        new Date().toISOString().slice(0, 10) +
        ".xlsx",
      data: XLSX.write(wb, { bookType: "xlsx", type: "array" }),
    });
    log(
      "Financial report exported",
      keys.length == 1 ? FR[a][0] : "All reports",
    );
    draw();
  } catch (e) {
    if (!e || e.code != "declined") toast("The file could not be saved.", true);
  }
};
const frp = [
  [
    "budget",
    "Budget vs actual",
    "Budget, approved or paid spend, pending and remaining for each project.",
  ],
  ["exp", "Expenses", "Every expense request with its status and requester."],
  ["bill", "Billing", "Project and contractor bills with payment status."],
  ["ledger", "Ledger", "Income, expenditure and payment updates."],
];
VIEWS.analytics = () =>
  (can2("finExport")
    ? `<h3 class="sec" style="margin-top:0">Financial reports (Excel)</h3><div class="grid2">${frp.map((r) => `<div class="panel"><h3>${r[1]}</h3><p class="note">${r[2]}</p>${btn("xl:" + r[0], "Download " + r[1])}</div>`).join("")}<div class="panel"><h3>All reports</h3><p class="note">One workbook with every sheet above.</p>${btn("xl:", "Download full workbook")}</div></div>`
    : "") + va();
[
  ["expenses", "exp"],
  ["bill", "bill"],
  ["ledger", "ledger"],
].forEach(([k, x]) => {
  const o = VIEWS[k];
  VIEWS[k] = () =>
    (can2("finExport")
      ? `<div class="tools">${btn("xl:" + x, "Download this report (Excel)")}</div>`
      : "") + o();
});


const vm2 = VIEWS.materials;
VIEWS.materials = () =>
  (can2("matEdit")
    ? fm(
      "Record stock in or stock out",
      [
        [
          "i",
          "Material",
          mine(D.materials).map((a) => [
            D.materials.indexOf(a),
            a.item +
            " (" +
            pn(a.project) +
            "), " +
            a.qty +
            " " +
            a.unit +
            " on hand",
          ]),
        ],
        [
          "dir",
          "Movement",
          [
            ["in", "Stock in"],
            ["out", "Stock out"],
          ],
        ],
        [
          "qty",
          "Quantity",
          null,
          'type="number" min="1" step="1" title="Quantity"',
        ],
      ],
      "mv",
      "Record movement",
    )
    : "") +
  vm2().replace(
    /<button class="btn sm" data-a="stk:[^"]*">[^<]*<\/button> ?/g,
    "",
  );
A.mv = (_, v) => {
  if (!g("matEdit")) return;
  const r = D.materials[v.i],
    q = +v.qty;
  if (!r || !mine([r]).length) return bad("Choose a material.");
  if (!Number.isInteger(q) || q < 1)
    return bad("Enter a whole number of 1 or more.");
  const out = v.dir == "out";
  if (out && q > r.qty)
    return bad(
      "Only " +
      r.qty +
      " " +
      r.unit +
      " on hand. You cannot take out more than that.",
    );
  r.qty += out ? -q : q;
  D.g.stock.unshift({
    id: ids(),
    project: r.project,
    type: out ? "Stock out" : "Stock in",
    item: r.item,
    qty: q,
    by: me.role,
    status: "Recorded",
    at: new Date().toLocaleString(),
  });
  log(
    out ? "Stock out" : "Stock in",
    r.item + " " + (out ? "-" : "+") + q + " " + r.unit,
  );
  draw();
};

(() => {
  document.body.insertAdjacentHTML(
    "beforeend",
    '<div id="lo" role="alertdialog" aria-modal="true" aria-labelledby="lot" aria-describedby="lod"><div class="box"><h3 id="lot">Sign out of BuildTrack?</h3><p id="lod" class="note">You will need your password and a verification code to sign back in.</p><div class="lob"><button class="btn alt" id="loc" type="button">Stay signed in</button><button class="btn" id="loy" type="button">Sign out</button></div></div></div>',
  );
  const doOut = $("out").onclick,
    lo = $("lo");
  const close = () => {
    lo.classList.remove("on");
    $("out").focus();
  };
  $("out").onclick = () => {
    if (!me) return;
    lo.classList.add("on");
    $("loc").focus();
  };
  $("loy").onclick = () => {
    lo.classList.remove("on");
    doOut();
  };
  $("loc").onclick = close;
  lo.addEventListener("click", (e) => {
    if (e.target == lo) close();
  });
  document.addEventListener("keydown", (e) => {
    if (!lo.classList.contains("on")) return;
    if (e.key == "Escape") {
      e.preventDefault();
      close();
    } else if (e.key == "Tab") {
      const a = [$("loc"), $("loy")],
        i = a.indexOf(document.activeElement);
      e.preventDefault();
      a[(i + (e.shiftKey ? -1 : 1) + 2) % 2].focus();
    }
  });
})();
