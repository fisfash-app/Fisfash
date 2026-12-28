import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, signInAnonymously, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, addDoc, updateDoc, collection, query, where, orderBy, limit, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBzu4keM7aiemEbtXtFTGyvfemFUG0dm9g",
  authDomain: "fisfash-ec549.firebaseapp.com",
  projectId: "fisfash-ec549",
  storageBucket: "fisfash-ec549.firebasestorage.app",
  messagingSenderId: "844847019466",
  appId: "1:844847019466:web:abbab94de14b7328588b33"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const $ = (id) => document.getElementById(id);
const AVATARS = ["🐻","🐼","🐻‍❄️","🐦","🍓","🍑","🍒","🌸"];
const ADMIN_UID = ""; // পরে এখানে তোমার ইউআইডি বসাবে
let me = null;      // আমার uid
let myProfile = {}; // আমার প্রোফাইল

// ---------- ডার্ক / লাইট মোড ----------
function setTheme(t){ document.documentElement.setAttribute("data-theme", t); localStorage.setItem("theme", t); }
setTheme(localStorage.getItem("theme") || "light");
$("themeBtn").onclick = () => setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");

// ---------- নিচের মেনু ----------
document.querySelectorAll("nav button").forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll("nav button").forEach((x) => x.classList.remove("on"));
    document.querySelectorAll("#mainApp .page").forEach((x) => x.classList.remove("on"));
    b.classList.add("on");
    $(b.dataset.p).classList.add("on");
  };
});

// ---------- অ্যানিমেশন ----------
const ANIMS = {
  birds: ["🐦","🕊️","🐤"], roses: ["🌹","🌷"], flowers: ["🌸","🌼","💮"],
  hearts: ["💗","💖","💕"], bear: ["🐻"], panda: ["🐼"]
};
function play(type){
  const list = ANIMS[type] || ANIMS.hearts;
  if (type === "bear" || type === "panda") {
    const s = document.createElement("div");
    s.className = "peek"; s.textContent = list[0];
    document.body.appendChild(s); setTimeout(() => s.remove(), 2600); return;
  }
  for (let i = 0; i < 18; i++) {
    const s = document.createElement("div");
    s.className = (type === "birds") ? "fly" : "fall";
    s.textContent = list[i % list.length];
    s.style.left = Math.random() * 90 + "vw";
    if (type === "birds") s.style.bottom = "-40px";
    s.style.animationDelay = Math.random() * 1.2 + "s";
    document.body.appendChild(s); setTimeout(() => s.remove(), 5000);
  }
}
window.play = play;

// ---------- ছবি ছোট করা (প্রোফাইল পিক) ----------
function shrink(file){
  return new Promise((res) => {
    const img = new Image(); const r = new FileReader();
    r.onload = () => { img.src = r.result; };
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = 96; c.height = 96;
      c.getContext("2d").drawImage(img, 0, 0, 96, 96);
      res(c.toDataURL("image/jpeg", 0.7));
    };
    r.readAsDataURL(file);
  });
}

// ---------- শুরু ----------
const params = new URLSearchParams(location.search);
const target = params.get("u"); // কারো লিংকে ঢুকলে

onAuthStateChanged(auth, async (user) => {
  if (!user) { await signInAnonymously(auth); return; }
  me = user.uid;
  const snap = await getDoc(doc(db, "users", me));
  if (!snap.exists()) {
    myProfile = { nick: "বন্ধু" + Math.floor(Math.random()*900+100), avatar: AVATARS[0], createdAt: serverTimestamp() };
    await setDoc(doc(db, "users", me), myProfile);
  } else { myProfile = snap.data(); }
  $("nick").value = myProfile.nick || "";
  $("myLink").value = location.origin + location.pathname + "?u=" + me;
  buildAvatars();
  if (target && target !== me) { await openSendPage(); }
  if (window.startMain) window.startMain();
});

function buildAvatars(){
  $("avatarRow").innerHTML = "";
  AVATARS.forEach((a) => {
    const b = document.createElement("button");
    b.className = "small"; b.textContent = a;
    b.onclick = () => { myProfile.avatar = a; myProfile.photo = null; };
    $("avatarRow").appendChild(b);
  });
}
$("saveProfile").onclick = async () => {
  myProfile.nick = $("nick").value.trim() || myProfile.nick;
  const f = $("avatarFile").files[0];
  if (f) myProfile.photo = await shrink(f);
  await updateDoc(doc(db, "users", me), { nick: myProfile.nick, avatar: myProfile.avatar || AVATARS[0], photo: myProfile.photo || null });
  alert("সেভ হয়েছে 🌸");
};

// ---------- লিংক কপি ----------
$("copyBtn").onclick = async () => {
  try { await navigator.clipboard.writeText($("myLink").value); alert("কপি হয়েছে 🔗"); }
  catch { $("myLink").select(); document.execCommand("copy"); alert("কপি হয়েছে 🔗"); }
};

// ---------- মেসেজ পাঠানোর পেজ ----------
async function openSendPage(){
  const t = await getDoc(doc(db, "users", target));
  if (!t.exists()) return;
  $("toName").textContent = (t.data().nick || "") + " কে মেসেজ পাঠাও 💌";
  $("sendPage").classList.add("on");
}
$("sendBtn").onclick = async () => {
  const text = $("msgText").value.trim();
  if (!text) return alert("কিছু লেখো");
  let hidden = $("hideMe").checked;
  if (hidden) {
    const s = await getDoc(doc(db, "users", me));
    const until = s.data().senderUntil;
    if (!until || until.toMillis() < Date.now()) {
      alert("নাম গোপন রাখতে প্রেরক সাবস্ক্রিপশন (১০ টাকা) লাগবে। সেটিংস থেকে নাও।");
      return;
    }
  }
  await addDoc(collection(db, "messages"), {
    to: target, from: me, fromName: $("senderName").value.trim() || "অজানা",
    text, anim: $("animPick").value, hidden, createdAt: serverTimestamp()
  });
  play($("animPick").value);
  $("msgText").value = "";
  alert("পাঠানো হয়েছে 💌");
};

// পরের অংশে বাকি ফিচার আসবে
export { db, auth, me, myProfile, play, $, doc, getDoc, setDoc, addDoc, updateDoc, collection, query, where, orderBy, limit, onSnapshot, serverTimestamp, ADMIN_UID, AVATARS };
import { arrayUnion, increment, deleteDoc, Timestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const esc = (s) => { const d = document.createElement("div"); d.textContent = s ?? ""; return d.innerHTML; };
let isRecvSub = false;
let room = "global";
let unsubChat = null;
let played = false;

window.startMain = async function(){
  const s = await getDoc(doc(db, "users", me));
  const d = s.data() || {};
  isRecvSub = !!(d.receiverUntil && d.receiverUntil.toMillis() > Date.now());
  loadInbox(); loadPolls(); loadChat(); buildLocationBtn();
  if (me === ADMIN_UID && ADMIN_UID) loadAdmin();
};

// ---------- ইনবক্স ----------
function loadInbox(){
  onSnapshot(query(collection(db, "messages"), where("to", "==", me), limit(100)), (snap) => {
    const rows = snap.docs.map((x) => ({ id: x.id, ...x.data() }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    const box = $("inboxList"); box.innerHTML = "";
    const seen = JSON.parse(localStorage.getItem("seen") || "[]");
    rows.forEach((m) => {
      const name = m.hidden ? "🙈 গোপন" : (isRecvSub ? "👤 " + esc(m.fromName) : "🔒 নাম দেখতে সাবস্ক্রিপশন লাগবে");
      const div = document.createElement("div"); div.className = "msg";
      div.innerHTML = `<b>${name}</b><p>${esc(m.text)}</p>`;
      if (isRecvSub) {
        const b = document.createElement("button"); b.className = "small"; b.textContent = "↩️ রিপ্লাই";
        b.onclick = () => reply(m); div.appendChild(b);
      }
      box.appendChild(div);
      if (!seen.includes(m.id)) { seen.push(m.id); if (!played) { played = true; play(m.anim); } }
    });
    localStorage.setItem("seen", JSON.stringify(seen.slice(-300)));
  });
}
async function reply(m){
  const text = prompt("তোমার রিপ্লাই লেখো"); if (!text) return;
  const anim = prompt("অ্যানিমেশন: birds, bear, roses, flowers, panda, hearts", "hearts") || "hearts";
  await addDoc(collection(db, "messages"), { to: m.from, from: me, fromName: myProfile.nick || "বন্ধু", text, anim, hidden: false, replyTo: m.id, createdAt: serverTimestamp() });
  alert("রিপ্লাই গেছে 💌");
}

// ---------- পোল ও নমিনেশন ----------
$("pollMake").onclick = async () => {
  const q = $("pollQ").value.trim(); if (!q) return;
  await addDoc(collection(db, "polls"), { q, options: [], votes: {}, voters: {}, owner: me, createdAt: serverTimestamp() });
  $("pollQ").value = "";
};
function loadPolls(){
  onSnapshot(query(collection(db, "polls"), limit(50)), (snap) => {
    const box = $("pollList"); box.innerHTML = "";
    snap.docs.map((x) => ({ id: x.id, ...x.data() }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
      .forEach((p) => {
        const card = document.createElement("div"); card.className = "card";
        card.innerHTML = `<b>🗳️ ${esc(p.q)}</b>`;
        p.options.forEach((o, i) => {
          const row = document.createElement("div");
          const count = (p.votes || {})[i] || 0;
          const mine = (p.voters || {})[me] === i;
          row.innerHTML = `${mine ? "✅" : "⚪"} ${esc(o)} — <b>${count}</b> `;
          const b = document.createElement("button"); b.className = "small"; b.textContent = "ভোট";
          b.onclick = () => vote(p, i); row.appendChild(b); card.appendChild(row);
        });
        const n = document.createElement("button"); n.textContent = "➕ নমিনেট করো";
        n.onclick = async () => {
          const name = prompt("কাকে নমিনেট করবে?"); if (!name) return;
          if (p.options.includes(name.trim())) return;
          await updateDoc(doc(db, "polls", p.id), { options: arrayUnion(name.trim()) });
        };
        card.appendChild(n);
        box.appendChild(card);
      });
  });
}
async function vote(p, i){
  if ((p.voters || {})[me] !== undefined) return alert("তুমি আগেই ভোট দিয়েছো");
  await updateDoc(doc(db, "polls", p.id), { ["votes." + i]: increment(1), ["voters." + me]: i });
}

// ---------- গ্লোবাল চ্যাট ----------
const blocked = () => JSON.parse(localStorage.getItem("blocked") || "[]");
$("room").onchange = () => { room = $("room").value; loadChat(); };
function loadChat(){
  if (unsubChat) unsubChat();
  unsubChat = onSnapshot(query(collection(db, "rooms", room, "msgs"), orderBy("createdAt", "desc"), limit(60)), (snap) => {
    const box = $("chatList"); box.innerHTML = "";
    snap.docs.reverse().forEach((x) => {
      const m = x.data();
      if (blocked().includes(m.uid)) return;
      const div = document.createElement("div"); div.className = "msg" + (m.uid === me ? " mine" : "");
      const pic = m.photo ? `<img src="${m.photo}" width="28" height="28" style="border-radius:50%">` : `<span class="avatar">${esc(m.avatar || "🐻")}</span>`;
      div.innerHTML = `${pic}<b>${esc(m.nick)}</b><p>${esc(m.text)}</p>`;
      if (m.uid !== me) {
        const r = document.createElement("button"); r.className = "small"; r.textContent = "রিপোর্ট";
        r.onclick = async () => { await addDoc(collection(db, "reports"), { room, msgId: x.id, text: m.text, by: me, uid: m.uid, createdAt: serverTimestamp() }); alert("রিপোর্ট গেছে"); };
        const bl = document.createElement("button"); bl.className = "small"; bl.textContent = "ব্লক";
        bl.onclick = () => { localStorage.setItem("blocked", JSON.stringify([...blocked(), m.uid])); loadChat(); };
        div.appendChild(r); div.appendChild(bl);
      }
      if (me === ADMIN_UID && ADMIN_UID) {
        const dl = document.createElement("button"); dl.className = "small"; dl.textContent = "🗑";
        dl.onclick = () => deleteDoc(doc(db, "rooms", room, "msgs", x.id)); div.appendChild(dl);
      }
      box.appendChild(div);
    });
    box.scrollTop = box.scrollHeight;
  });
}
async function sendChat(text){
  if (!text.trim()) return;
  await addDoc(collection(db, "rooms", room, "msgs"), { uid: me, nick: myProfile.nick || "বন্ধু", avatar: myProfile.avatar || "🐻", photo: myProfile.photo || null, text: text.trim().slice(0, 500), createdAt: serverTimestamp() });
}
$("chatSend").onclick = async () => { await sendChat($("chatText").value); $("chatText").value = ""; };

// ---------- লোকেশন শেয়ার (অনুমতি নিয়ে) ----------
function buildLocationBtn(){
  const b = document.createElement("button"); b.textContent = "📍 আমার লোকেশন শেয়ার করো";
  b.onclick = () => {
    if (!confirm("তোমার বর্তমান লোকেশন এই চ্যাটে সবাই দেখতে পাবে। শেয়ার করবে?")) return;
    navigator.geolocation.getCurrentPosition(
      (p) => sendChat("📍 https://maps.google.com/?q=" + p.coords.latitude + "," + p.coords.longitude),
      () => alert("লোকেশনের অনুমতি পাওয়া যায়নি")
    );
  };
  $("chatPage").querySelector(".card").appendChild(b);
}

// ---------- সাবস্ক্রিপশন জমা ----------
$("subBtn").onclick = async () => {
  const trx = $("trxId").value.trim(); if (trx.length < 6) return alert("সঠিক ট্রানজেকশন আইডি দাও");
  await addDoc(collection(db, "payments"), { uid: me, plan: $("planPick").value, trx, status: "pending", createdAt: serverTimestamp() });
  $("trxId").value = ""; alert("জমা হয়েছে। যাচাইয়ের পর চালু হবে 💎");
};

// ---------- তোমার অ্যাডমিন অনুমোদন ----------
function loadAdmin(){
  const box = document.createElement("div"); box.className = "card"; box.innerHTML = "<h3>👑 অ্যাডমিন: পেমেন্ট</h3><div id=\"payList\"></div>";
  $("setPage").appendChild(box);
  onSnapshot(query(collection(db, "payments"), where("status", "==", "pending")), (snap) => {
    const list = $("payList"); list.innerHTML = "";
    snap.docs.forEach((x) => {
      const p = x.data(); const row = document.createElement("div"); row.className = "msg";
      row.innerHTML = `${esc(p.plan)} — ${esc(p.trx)} `;
      const ok = document.createElement("button"); ok.className = "small"; ok.textContent = "✅ অনুমোদন";
      ok.onclick = async () => {
        const field = p.plan === "sender10" ? "senderUntil" : "receiverUntil";
        await updateDoc(doc(db, "users", p.uid), { [field]: Timestamp.fromMillis(Date.now() + 30 * 24 * 3600 * 1000) });
        await updateDoc(doc(db, "payments", x.id), { status: "approved" });
      };
      row.appendChild(ok); list.appendChild(row);
    });
  });
}