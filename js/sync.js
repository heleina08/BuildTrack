

const PLAIN = ["materials", "equipment", "expenses", "purch", "incidents", "tasks"];

const MODULES = [...PLAIN, ...Object.keys(G).filter((k) => k != "ledger")];
const listOf = (m) => (PLAIN.includes(m) ? D[m] : D.g[m]);
MODULES.forEach((m) => (listOf(m).length = 0)); 
const makeId = (m, n) =>
  ({ expenses: "E-" + (100 + n), purch: "R-" + n, incidents: "I-" + (20 + n), tasks: "T" + n })[m] ||
  (PLAIN.includes(m) ? undefined : n);


const pack = (item) => {
  const { _n, _saved, id, blob, ...data } = item;
  return data;
};

let loadSeq = 0; 
let saving = 0;
let lastSig = "";
let loadFailed = false; 


async function loadRecords() {
  const seq = ++loadSeq;
  const { data, error } = await sb.from("records").select("*").order("n");
  if (seq !== loadSeq || !me) return false; 
  if (error) {
    if (!loadFailed) toast("Could not load data: " + error.message, true);
    loadFailed = true;
    return false;
  }
  loadFailed = false;

  MODULES.forEach((m) => {
    const rows = data.filter((r) => r.module === m);
    if (!PLAIN.includes(m)) rows.reverse(); 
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


async function refreshRecords(force) {
  if (!me || (saving && force !== true)) return; 
  const changed = await loadRecords();
  if (me && (changed || force === true)) redraw();
}


async function saveChanges() {
  if (!me) return;
  const jobs = [];
  MODULES.forEach((m) =>
    listOf(m).forEach((item) => {
      if (!item._n) {
        
        item.at = item.at || new Date().toLocaleString();
        item.ts = item.ts || new Date().toISOString();
        item.byName = item.byName || me.name;
        item.byEmail = item.byEmail || me.email;
      }
      const data = pack(item);
      const text = JSON.stringify(data);
      if (item._saved === text) return;
      item._saved = text; 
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
  
  const failed = results.find((r, i) => r.error || (jobs[i].update && !r.data.length));
  if (failed)
    toast("Not saved: " + (failed.error?.message || "your role cannot change this."), true);
  await refreshRecords(true); 
}


Object.keys(A).forEach((name) => {
  const action = A[name];
  A[name] = async (a, v) => {
    saving++;
    try {
      await action(a, v);
      await saveChanges();
    } finally {
      saving--;
    }
  };
});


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
      if (mine !== channel || !me) return;
      if (status === "SUBSCRIBED") refreshRecords(); 
      if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(status))
        retryTimer = setTimeout(listen, 5000); 
    });
}


const drawBeforeSync = draw;
draw = function () {
  drawBeforeSync();
  if (!me || me === syncUser) return;
  syncUser = me;
  lastSig = "";
  refreshRecords(true);
  setTimeout(() => me === syncUser && listen(), 1000);
};


setInterval(() => refreshRecords(), 10000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshRecords();
});

$("loy").addEventListener("click", () => {
  MODULES.forEach((m) => (listOf(m).length = 0));
  syncUser = null;
  channel = null;
  lastSig = "";
  loadSeq++; 
  clearTimeout(retryTimer);
  clearTimeout(waitTimer);
});