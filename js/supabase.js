
const SUPABASE_URL = "https://pxkvtouyoeydetnzmuad.supabase.co";
const SUPABASE_KEY = "sb_publishable_e0sBE0QNQ15EhXjchCObPg_ivB2eHIN";  

const ready = SUPABASE_URL.startsWith("https://");
const sb = ready
  ? supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
  : null;
if (ready) $("login").style.visibility = "hidden";

let pendingEmail = "";
let signingUp = false;
const say = (text) => ($("e").textContent = text);

function showStep(n) {
  $("step1").hidden = n !== 1;
  $("step2").hidden = n !== 2;
  $("signup").hidden = n !== 3;
  document.querySelector("#login h2").textContent =
    n === 3 ? "Create account" : "Sign in";
}

function askForCode(email, isNewAccount) {
  pendingEmail = email;
  signingUp = isNewAccount;
  $("code").value = "";
  $("sent").textContent =
    "We sent a code to " + email + ". Check your inbox and spam folder.";
  showStep(2);
  $("code").focus();
}

async function busy(button, work) {
  button.disabled = true;
  say("");
  try {
    await work();
  } catch (err) {
    say("Could not reach Supabase. Check your internet and try again.");
  }
  button.disabled = false;
}

$("go").onclick = () =>
  busy($("go"), async () => {
    if (!ready)
      return say("Add your Supabase URL and key in js/supabase.js first.");
    const email = $("email").value.trim().toLowerCase();

    const first = await sb.auth.signInWithPassword({
      email,
      password: $("p").value,
    });
    if (first.error?.code === "email_not_confirmed") {
      const again = await sb.auth.resend({ type: "signup", email });
      if (again.error) return say(again.error.message);
      return askForCode(email, true);
    }
    if (first.error) return say(first.error.message);

    await sb.auth.signOut({ scope: "local" });

    if (!first.data.user.app_metadata.role)
      return say("Your account is waiting for the admin to approve it.");

    const sent = await sb.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false },
    });
    if (sent.error) return say(sent.error.message);

    $("p").value = "";
    askForCode(email, false);
  });

$("verify").onclick = () =>
  busy($("verify"), async () => {
    const { data, error } = await sb.auth.verifyOtp({
      email: pendingEmail,
      token: $("code").value.trim(),
      type: "email",
    });
    if (error) return say("That code is wrong or expired.");

    if (signingUp) {
      await sb.auth.signOut({ scope: "local" });
      showStep(1);
      return say(
        "Email confirmed. Please wait for the admin to approve your account.",
      );
    }

    if (!enterApp(data.user, false)) {
      await sb.auth.signOut({ scope: "local" });
      showStep(1);
      return say("Your account has no role yet. Ask the admin to set one.");
    }
    $("code").value = "";
    showStep(1);
  });

function enterApp(user, restoring) {
  const role = user.app_metadata.role;
  const person = USERS.find((u) => u.role === role);
  if (!person) return false;

  me = { ...person, proj: [], name: user.user_metadata.full_name || person.name };
  me.email = user.email;
  me.uid = user.id;
  try {
    me.pic = localStorage.getItem("bt_pic_" + user.id) || undefined;
  } catch (err) {
  }
  if (!restoring) log("Login", ROLES[role] + " with email code");
  $("login").style.display = "none";
  $("login").style.visibility = "";
  $("app").style.display = "grid";

  page = "dash";
  if (restoring) {
    try {
      const saved = localStorage.getItem("bt_page_" + user.id);
      if (saved && NAVS[saved] && can(saved)) page = saved;
    } catch (err) {
    }
  }
  draw();
  return true;
}

window.addEventListener("load", async () => {
  if (!ready) return;
  try {
    const { data } = await sb.auth.getSession();
    if (data.session) {
      const check = await sb.auth.getUser();
      if (!check.error && check.data.user && enterApp(check.data.user, true))
        return;
      await sb.auth.signOut({ scope: "local" });
    }
  } catch (err) {
  }
  $("login").style.visibility = "";
});

$("back").onclick = () => {
  showStep(1);
  say("");
};

$("sr").innerHTML = Object.entries(ROLES)
  .filter(([key]) => key !== "admin")
  .map(([key, label]) => `<option value="${key}">${label}</option>`)
  .join("");
eye($("sp1"));
eye($("sp2"));

$("tosignup").onclick = () => {
  showStep(3);
  say("");
};
$("cancel").onclick = () => {
  showStep(1);
  say("");
};

$("create").onclick = () =>
  busy($("create"), async () => {
    if (!ready)
      return say("Add your Supabase URL and key in js/supabase.js first.");
    const name = $("sn").value.trim();
    const email = $("se").value.trim().toLowerCase();
    const password = $("sp1").value;
    const strong = [/.{12,}/, /[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].every(
      (r) => r.test(password),
    );

    if (!name) return say("Enter your full name.");
    if (!email.includes("@")) return say("Enter a valid email address.");
    if (!strong) return say("That password is too weak.");
    if (password !== $("sp2").value) return say("Passwords do not match.");

    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: { data: { full_name: name, requested_role: $("sr").value } },
    });
    if (error) return say(error.message);
    if (data.user?.identities?.length === 0)
      return say("That email already has an account.");
    if (data.session) {
      await sb.auth.signOut({ scope: "local" });
      return say(
        'Turn on "Confirm email" in Supabase, or no code will be sent.',
      );
    }

    $("sp1").value = $("sp2").value = "";
    askForCode(email, true);
  });

[
  ["p", "go"],
  ["code", "verify"],
].forEach(([input, button]) =>
  $(input).addEventListener(
    "keydown",
    (e) => e.key === "Enter" && $(button).click(),
  ),
);

$("loy").addEventListener(
  "click",
  () => sb && sb.auth.signOut({ scope: "local" }),
);

const usersPageBefore = VIEWS.users;
VIEWS.users = () =>
  '<div class="panel" style="margin-bottom:1rem"><h3>Waiting for approval</h3><div id="pending">Loading...</div></div>' +
  usersPageBefore();

async function loadPending() {
  const box = $("pending");
  const { data, error } = await sb.rpc("pending_accounts");
  if (error) return (box.textContent = "Could not load: " + error.message);
  if (!data.length) return (box.textContent = "No one is waiting.");

  const options = (asked) =>
    Object.entries(ROLES)
      .filter(([key]) => key !== "admin")
      .map(
        ([key, label]) =>
          `<option value="${key}" ${key === asked ? "selected" : ""}>${label}</option>`,
      )
      .join("");

  box.innerHTML = tbl(
    ["Name", "Email", "Role", "Project (optional)", ""],
    data.map(
      (u) =>
        `<tr><td>${esc(u.full_name || "(no name)")}</td><td>${esc(u.email)}</td>
        <td><select class="rolepick" aria-label="Role">${options(u.requested_role)}</select></td>
        <td><select class="projpick" aria-label="Project"><option value="">No project yet</option>${projOpts().map((p) => `<option value="${esc(p[0])}">${esc(p[1])}</option>`).join("")}</select></td>
        <td><button class="btn sm" type="button">Approve</button></td></tr>`,
    ),
  );

  box.querySelectorAll("tbody tr").forEach((row, i) => {
    const button = row.querySelector("button");
    button.onclick = async () => {
      button.disabled = true;
      const role = row.querySelector(".rolepick").value;
      const project = row.querySelector(".projpick").value;
      const { error } = await sb.rpc("approve_account", {
        user_id: data[i].id,
        new_role: role,
      });
      if (error) {
        button.disabled = false;
        return toast(error.message, true);
      }
      log("Account approved", data[i].email + " as " + ROLES[role]);
      if (project) {
        const put = await sb.rpc("assign_to_project", { p_project: project, p_user: data[i].id });
        if (put.error) toast("Approved, but could not add to the project: " + put.error.message, true);
        else log("Project access granted", data[i].email + " to " + pn(project));
      }
      if (typeof loadAccounts == "function") await loadAccounts(true);
      draw();
    };
  });
}

const drawBeforeApprovals = draw;
draw = function () {
  drawBeforeApprovals();
  if (page === "users") loadPending();
};

let waiting = [];
let wantedEmail = "";
let notes = [];
let lastWaitLoad = 0;

$("av").insertAdjacentHTML(
  "beforebegin",
  '<button class="btn alt" id="bell" type="button" aria-expanded="false" aria-label="Notifications">🔔 <span id="bellCount"></span></button>',
);
document.body.insertAdjacentHTML("beforeend", '<div id="notes" hidden></div>');
document.head.insertAdjacentHTML(
  "beforeend",
  `<style>
  #notes { position: fixed; z-index: 40; width: min(340px, calc(100vw - 24px));
    max-height: 60vh; overflow-y: auto; background: var(--panel); color: var(--ink);
    border: 1px solid var(--line); border-radius: 8px; box-shadow: 0 8px 24px rgba(0,0,0,.35); }
  #notes h3 { font-size: 15px; padding: .8rem 1rem; }
  #notes button { display: block; width: 100%; text-align: left; padding: .7rem 1rem;
    background: none; color: inherit; border: 0; border-top: 1px solid var(--line); cursor: pointer; }
  #notes button:hover { background: rgba(127,127,127,.15); }
  #notes p { padding: .7rem 1rem; color: var(--mute); }
  #notes .nhead { display: flex; justify-content: space-between; align-items: center; gap: 1rem; }
  #notes .nhead h3 { margin: 0; }
  #notes #markRead { width: auto; border: 0; color: var(--hv); font-weight: 600;
    text-decoration: underline; }
  #notes button.unread { background: rgba(244,180,0,.18); box-shadow: inset 4px 0 0 var(--hv); }
  </style>`,
);

function showNotes(open) {
  $("notes").hidden = !open;
  $("bell").setAttribute("aria-expanded", open);
}

const readKey = () => "bt_read_" + (me ? me.uid || me.email : "");
function readIds() {
  try {
    return JSON.parse(localStorage.getItem(readKey())) || [];
  } catch (err) {
    return [];
  }
}

function buildNotes() {
  const list = [];
  const isAdmin = !!me && me.role === "admin";

  if (isAdmin)
    waiting.forEach((u) =>
      list.push({
        id: "acct:" + u.id,
        text: `<b>${esc(u.full_name || u.email)}</b> created an account and is waiting for approval.`,
        since: u.waiting_since,
        go: () => {
          wantedEmail = u.email;
          page = "users";
        },
      }),
    );

  (D.g.ann || [])
    .filter((r) => mine([r]).length && r.byEmail !== me.email)
    .slice(0, 10)
    .forEach((r) =>
      list.push({
        id: "ann:" + r.id,
        text: `<b>New announcement:</b> ${esc(r.subject || trunc(r.msg || "", 60))}<small class="by">by ${esc(whoName(r))}</small>`,
        since: r.ts,
        go: () => {
          page = "ann";
          OPEN_AFTER = 'tr[data-rec="ann|' + r.id + '"]';
        },
      }),
    );

  if (!["admin", "pm"].includes(me.role))
    mine(D.tasks)
      .filter((t) => taskSeen(t) && t.pct < 100)
      .slice(0, 10)
      .forEach((t) =>
        list.push({
          id: "task:" + t.id,
          text: `<b>Task assigned:</b> ${esc(t.title)}<small class="by">${esc(pn(t.project))}</small>`,
          since: t.ts,
          go: () => (page = "tasks"),
        }),
      );

  todo().forEach((t) =>
    list.push({
      id: "todo:" + t[0] + ":" + t[1],
      text: `<b>${t[1]}</b> ${esc(t[2])}`,
      go: () => (page = t[0]),
    }),
  );

  return list.sort((a, b) => (b.since ? +new Date(b.since) : 0) - (a.since ? +new Date(a.since) : 0));
}

let OPEN_AFTER = "";

function showCount() {
  notes = me ? buildNotes() : [];
  const read = readIds();
  const n = notes.filter((x) => !read.includes(x.id)).length;
  $("bellCount").textContent = n > 99 ? "99+" : n || "";
  $("bell").title = n + " unread notification(s)";
}

function markRead(items) {
  const ids = [...new Set([...readIds(), ...items.map((x) => x.id)])].slice(-300);
  try {
    localStorage.setItem(readKey(), JSON.stringify(ids));
  } catch (err) {
  }
  showCount();
}

function fillNotes() {
  showCount();
  const read = readIds();
  $("notes").innerHTML =
    '<div class="nhead"><h3>Notifications</h3><button type="button" id="markRead">Mark all read</button></div>' +
    (notes
      .map(
        (x, i) =>
          `<button type="button" data-i="${i}" class="${read.includes(x.id) ? "" : "unread"}">${x.text}</button>`,
      )
      .join("") || "<p>No notifications.</p>");

  $("markRead").onclick = (e) => {
    e.stopPropagation();
    markRead(notes);
    fillNotes();
  };

  $("notes")
    .querySelectorAll("[data-i]")
    .forEach((b) => {
      b.onclick = () => {
        const item = notes[b.dataset.i];
        markRead([item]);
        showNotes(false);
        q = f = "";
        resetFil();
        item.go();
        OP = {};
        draw();
        if (OPEN_AFTER) {
          const row = document.querySelector(OPEN_AFTER);
          OPEN_AFTER = "";
          if (row) openDetail(row);
        }
      };
    });
}

async function updateBell(force) {
  if (!me) {
    $("bell").style.display = "none";
    return showNotes(false);
  }
  $("bell").style.display = "";
  if (me.role === "admin" && (force || Date.now() - lastWaitLoad > 20000)) {
    lastWaitLoad = Date.now();
    const { data, error } = await sb.rpc("pending_accounts");
    if (!error) waiting = data;
  }
  showCount();
  if (!$("notes").hidden) fillNotes();
}

$("bell").onclick = async () => {
  if (!$("notes").hidden) return showNotes(false);
  await updateBell(true);
  fillNotes();
  showNotes(true);
  const r = $("bell").getBoundingClientRect();
  const width = $("notes").offsetWidth;
  $("notes").style.top = r.bottom + 8 + "px";
  $("notes").style.right =
    Math.max(12, Math.min(innerWidth - r.right, innerWidth - width - 12)) +
    "px";
};

document.addEventListener("click", (e) => {
  if (!$("notes").contains(e.target) && !$("bell").contains(e.target))
    showNotes(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") showNotes(false);
});

const loadPendingBefore = loadPending;
loadPending = async function () {
  await loadPendingBefore();
  if (!wantedEmail) return;
  const row = [...document.querySelectorAll("#pending tbody tr")].find(
    (tr) => tr.cells[1].textContent === wantedEmail,
  );
  if (!row) return;
  wantedEmail = "";
  row.style.outline = "3px solid var(--hv)";
  row.scrollIntoView({ block: "center" });
  row.querySelector("select").focus();
};

const drawBeforeBell = draw;
draw = function () {
  drawBeforeBell();
  updateBell();
};
setInterval(() => me && updateBell(), 30000);

function timeAgo(since) {
  const total = Math.max(0, Math.floor((Date.now() - new Date(since)) / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor(total / 3600) % 24;
  const m = Math.floor(total / 60) % 60;
  const s = total % 60;
  if (d) return `${d}d ${h}h ${m}m ${s}s ago`;
  if (h) return `${h}h ${m}m ${s}s ago`;
  if (m) return `${m}m ${s}s ago`;
  return `${s}s ago`;
}

const fillNotesBefore = fillNotes;
fillNotes = function () {
  fillNotesBefore();
  $("notes")
    .querySelectorAll("[data-i]")
    .forEach((b) => {
      const since = notes[b.dataset.i] && notes[b.dataset.i].since;
      if (!since) return;
      const time = document.createElement("small");
      time.dataset.since = since;
      time.textContent = timeAgo(time.dataset.since);
      time.style.cssText = "display:block;margin-top:4px;color:var(--hv)";
      b.append(time);
    });
};

setInterval(() => {
  document.querySelectorAll("#notes [data-since]").forEach((time) => {
    time.textContent = timeAgo(time.dataset.since);
  });
}, 1000);

$("bell").innerHTML =
  '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 0112 0c0 6 2 8 2 8H4s2-2 2-8M10 21h4"/></svg><b id="bellCount"></b>';

document.head.insertAdjacentHTML(
  "beforeend",
  "<style>#bellCount:empty { display: none; }</style>",
);

const showCountBefore = showCount;
showCount = function () {
  showCountBefore();
  $("bell").classList.toggle("has", $("bellCount").textContent !== "");
};

D.projects = [];
let liveUser = null;

async function loadProjects() {
  const { data, error } = await sb
    .from("projects")
    .select("*, project_budgets(amount)")
    .order("id");
  if (error) return toast("Could not load projects: " + error.message, true);
  if (!me) return;

  D.projects = data.map((p) => {
    const b = [p.project_budgets].flat()[0];
    return {
      id: p.id, name: p.name, site: p.site, status: p.status, progress: p.progress,
      budget: b ? "₱" + (b.amount / 1e6).toFixed(1) + "M" : "—",
    };
  });
  if (!GLOBAL.includes(me.role)) me.proj = D.projects.map((p) => p.id);
}

function redraw() {
  const fields = () => [...document.querySelectorAll("#view .fm [name]:not([type=file])")];
  const old = fields();
  const values = old.map((x) => x.value);
  const focus = old.indexOf(document.activeElement);
  draw();
  fields().forEach((x, i) => {
    if (values[i] === undefined) return;
    if (x.name === "project") {
      if (![...x.options].some((o) => o.value === values[i])) return;
      x.value = values[i];
      x.dispatchEvent(new Event("change"));
      return;
    }
    if (x.tagName === "SELECT" && ![...x.options].some((o) => o.value === values[i])) return;
    x.value = values[i];
  });
  if (focus >= 0) fields()[focus]?.focus();
}

async function refreshProjects() {
  if (!me) return;
  await loadProjects();
  if (me) redraw();
}

const drawBeforeProjects = draw;
draw = function () {
  drawBeforeProjects();
  if (!me || me === liveUser) return;
  liveUser = me;
  sb.removeAllChannels();
  const channel = sb.channel("projects-" + Date.now());
  ["projects", "project_budgets", "project_members"].forEach((table) =>
    channel.on("postgres_changes", { event: "*", schema: "public", table }, refreshProjects),
  );
  channel.subscribe();
  refreshProjects();
};

$("loy").addEventListener("click", () => {
  sb.removeAllChannels();
  D.projects = [];
  liveUser = null;
});

A.pnew = async (_, v) => {
  if (!g("projNew")) return;
  if (!v.name.trim() || !v.site.trim() || !(+v.bud > 0))
    return bad("Enter a name, a site and a budget.");
  const { data, error } = await sb
    .from("projects")
    .insert({ name: v.name.trim(), site: v.site.trim() })
    .select("id")
    .single();
  if (error) return bad(error.message);
  const budget = await sb
    .from("project_budgets")
    .insert({ project_id: data.id, amount: +v.bud * 1e6 });
  if (budget.error) return bad(budget.error.message);
  log("Project created", v.name);
  await loadProjects();
  draw();
};

A.pupd = async (_, v) => {
  if (!g("projUpd")) return;
  if (!v.project || v.pct === "" || !(+v.pct >= 0 && +v.pct <= 100))
    return bad("Choose a project and a progress from 0 to 100.");
  const { data, error } = await sb
    .from("projects")
    .update({ status: v.status, progress: Math.round(+v.pct) })
    .eq("id", v.project)
    .select();
  if (error || !data.length) return bad(error?.message || "You cannot update that project.");
  log("Project updated", data[0].name);
  await loadProjects();
  draw();
};

A.pdel = async (_, v) => {
  if (!g("projNew")) return;
  if (!v.project) return bad("Choose a project.");
  if (ARM !== v.project) {
    ARM = v.project;
    return bad("Select Delete project again to confirm.");
  }
  ARM = "";
  const { data, error } = await sb.from("projects").delete().eq("id", v.project).select();
  if (error || !data.length) return bad(error?.message || "You cannot delete that project.");
  log("Project deleted", data[0].name);
  await loadProjects();
  draw();
};