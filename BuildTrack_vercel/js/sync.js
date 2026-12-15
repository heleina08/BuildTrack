/* Saves the other pages in Supabase and updates everyone's screen.
   Load this AFTER supabase.js (it uses redraw() from the Projects step). */

const PLAIN = ["materials", "equipment", "expenses", "purch", "incidents", "tasks"];
// the ledger is built from Expenses and Billing, so it is never loaded or saved on its own
const MODULES = [...PLAIN, ...Object.keys(G).filter((k) => k != "ledger")];
const listOf = (m) => (PLAIN.includes(m) ? D[m] : D.g[m]);
MODULES.forEach((m) => (listOf(m).length = 0)); // remove the sample data

// the ID people see, made from the database number so it never repeats
const makeId = (m, n) =>
  ({ expenses: "E-" + (100 + n), purch: "R-" + n, incidents: "I-" + (20 + n), tasks: "T" + n })[m] ||
  (PLAIN.includes(m) ? undefined : n);

// what gets saved: everything except our helper fields
const pack = (item) => {
  const { _n, _saved, id, blob, ...data } = item;
  return data;
};

let loadSeq = 0; // so an old answer never replaces a newer one
let saving = 0; // above 0 while one of our own changes is on its way
let lastSig = ""; // fingerprint of the data on screen, to redraw only on real changes
let loadFailed = false; // so a broken connection shows one message, not one every 10 seconds

// returns true when the data is different from what was on screen
async function loadRecords() {
  const seq = ++loadSeq;
  const { data, error } = await sb.from("records").select("*").order("n");
  if (seq !== loadSeq || !me) return false; // a newer load or a sign out came first
  if (error) {
    if (!loadFailed) toast("Could not load data: " + error.message, true);
    loadFailed = true;
    return false;
  }
  loadFailed = false;

  MODULES.forEach((m) => {
    const rows = data.filter((r) => r.module === m);
    if (!PLAIN.includes(m)) rows.reverse(); // newest first on these pages
    const list = listOf(m);
    list.length = 0;
    rows.forEach((r) => {
      const item = { ...r.data, _n: r.n };
      const id = makeId(m, r.n);
      if (id !== undefined) item.id = id;
      item._saved = JSON.stringify(pack(item));
      list.push(item);
    });
  });

  const sig = data.map((r) => r.n + ":" + JSON.stringify(r.data)).join("|");
  const changed = sig !== lastSig;
  lastSig = sig;
  return changed;
}

// force = true redraws even if nothing changed (used after our own save)
async function refreshRecords(force) {
  if (!me || (saving && force !== true)) return; // our own save will refresh when it is done
  const changed = await loadRecords();
  if (me && (changed || force === true)) redraw();
}

// send whatever is new or changed
async function saveChanges() {
  if (!me) return;
  const jobs = [];
  MODULES.forEach((m) =>
    listOf(m).forEach((item) => {
      if (!item._n) {
        // new record: remember who made it and when
        item.at = item.at || new Date().toLocaleString();
        item.ts = item.ts || new Date().toISOString();
        item.byName = item.byName || me.name;
        item.byEmail = item.byEmail || me.email;
      }
      const data = pack(item);
      const text = JSON.stringify(data);
      if (item._saved === text) return;
      item._saved = text; // so it is not sent twice
      const row = { module: m, project_id: data.project || null, data };
      jobs.push(
        item._n
          ? { update: true, run: sb.from("records").update(row).eq("n", item._n).select() }
          : { update: false, run: sb.from("records").insert(row) },
      );
    }),
  );
  if (!jobs.length) return;

  const results = await Promise.all(jobs.map((j) => j.run));
  // a blocked update is not an error, it just changes zero rows
  const failed = results.find((r, i) => r.error || (jobs[i].update && !r.data.length));
  if (failed)
    toast("Not saved: " + (failed.error?.message || "your role cannot change this."), true);
  await refreshRecords(true); // show the saved version (or undo what was refused)
}

// after every button action, save the result
Object.keys(A).forEach((name) => {
  const action = A[name];
  A[name] = async (a, v) => {
    saving++;
    try {
      await action(a, v); // finish the change first, then save it
      await saveChanges();
    } finally {
      saving--;
    }
  };
});

// ---- live updates: every signed-in officer hears about every change ----
let syncUser = null;
let channel = null;
let retryTimer;
let waitTimer;
const soon = () => {
  clearTimeout(waitTimer);
  waitTimer = setTimeout(() => refreshRecords(), 300);
};

function listen() {
  clearTimeout(retryTimer);
  if (channel) sb.removeChannel(channel);
  const mine = (channel = sb.channel("records-" + Date.now()));
  mine
    .on("postgres_changes", { event: "*", schema: "public", table: "records" }, soon)
    .subscribe((status) => {
      if (mine !== channel || !me) return; // an old channel, ignore it
      if (status === "SUBSCRIBED") refreshRecords(); // catch up on anything missed
      if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(status))
        retryTimer = setTimeout(listen, 5000); // connection dropped, try again
    });
}

// after sign in, load everything and listen for changes
const drawBeforeSync = draw;
draw = function () {
  drawBeforeSync();
  if (!me || me === syncUser) return;
  syncUser = me;
  lastSig = "";
  refreshRecords(true);
  setTimeout(() => me === syncUser && listen(), 1000);
};

// safety net: if the live connection is ever blocked, still catch up
setInterval(() => refreshRecords(), 10000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshRecords();
});

$("loy").addEventListener("click", () => {
  MODULES.forEach((m) => (listOf(m).length = 0));
  syncUser = null;
  channel = null;
  lastSig = "";
  loadSeq++; // ignore any load that is still on its way
  clearTimeout(retryTimer);
  clearTimeout(waitTimer);
});