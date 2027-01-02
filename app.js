import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, signInAnonymously, onAuthStateChanged, setPersistence, browserLocalPersistence, EmailAuthProvider, linkWithCredential, signInWithEmailAndPassword, signOut, createUserWithEmailAndPassword, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, addDoc, updateDoc, collection, query, where, orderBy, limit, onSnapshot, serverTimestamp, runTransaction } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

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
setPersistence(auth, browserLocalPersistence).catch(()=>{});
const db = getFirestore(app);

const $ = (id) => document.getElementById(id);
const AVATARS = ["👤","✨","🌙","⭐","💬","🖤","🤍","🌸"];
const ADMIN_UID = "SN4wl3d23SbpqaoN5406NnRKlga2"; // Griffith (admin)
let me = null;      // আমার uid
let myProfile = {}; // আমার প্রোফাইল
let targetUid = null; // লিংকের মানুষটার আসল uid (ইউজারনেম হলেও)
function cleanUsername(v){ return (v||"").trim().replace(/^@+/,"").toLowerCase(); }
function validUsername(u){ return /^[a-z0-9._]{3,20}$/.test(u) && !u.startsWith(".") && !u.endsWith(".") && !u.includes(".."); }
function refreshMyLink(){
  const key = myProfile.username || me;
  $("myLink").value = "https://fisfash-ec549.web.app/?u=" + encodeURIComponent(key);
  if ($("myId")) $("myId").value = me || "";
  if ($("username") && document.activeElement !== $("username")) $("username").value = myProfile.username ? "@"+myProfile.username : "";
}

// ---------- ডার্ক / লাইট মোড ----------
function setTheme(t){ document.documentElement.setAttribute("data-theme", t); localStorage.setItem("theme", t); }
setTheme(localStorage.getItem("theme") || "mono");
document.querySelectorAll("[data-theme-pick]").forEach(b=>b.onclick=()=>setTheme(b.dataset.themePick));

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
  if (!user) { if (target) { await signInAnonymously(auth); } return; }
  me = user.uid;
  const snap = await getDoc(doc(db, "users", me));
  if (!snap.exists()) {
    myProfile = { nick: "বন্ধু" + Math.floor(Math.random()*900+100), avatar: AVATARS[0], createdAt: serverTimestamp() };
    await setDoc(doc(db, "users", me), myProfile);
  } else { myProfile = snap.data(); }
  $("nick").value = myProfile.nick || "";
  refreshMyLink();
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
$("copyIdBtn").onclick = async () => {
  const v = myProfile.username ? "@"+myProfile.username : me;
  try { await navigator.clipboard.writeText(v); } catch { $("myId").select(); document.execCommand("copy"); }
  alert("কপি হয়েছে: " + v);
};
$("saveProfile").onclick = async () => {
  const wanted = cleanUsername($("username").value);
  if (wanted && !validUsername(wanted)) return alert("ইউজারনেম ঠিক না। ৩–২০ অক্ষর, ছোট হাতের ইংরেজি/সংখ্যা/_/. দাও, যেমন @griffith_07");
  if (wanted && wanted !== (myProfile.username || "")) {
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, "usernames", wanted);
        const snap = await tx.get(ref);
        if (snap.exists() && snap.data().uid !== me) throw new Error("taken");
        tx.set(ref, { uid: me, createdAt: serverTimestamp() });
        if (myProfile.username) tx.delete(doc(db, "usernames", myProfile.username));
        tx.update(doc(db, "users", me), { username: wanted });
      });
      myProfile.username = wanted;
    } catch (e) {
      if (String(e && e.message).includes("taken")) return alert("দুঃখিত, @"+wanted+" নামটা অন্য কেউ আগেই নিয়েছে। আলাদা নাম দাও।");
      return alert("ইউজারনেম সেভ হয়নি। Firestore rules-এ usernames collection allow আছে কিনা দেখো।");
    }
  }
  myProfile.nick = $("nick").value.trim() || myProfile.nick;
  const f = $("avatarFile").files[0];
  if (f) myProfile.photo = await shrink(f);
  await updateDoc(doc(db, "users", me), { nick: myProfile.nick, username: myProfile.username || null, avatar: myProfile.avatar || AVATARS[0], photo: myProfile.photo || null });
  refreshMyLink();
  alert("সেভ হয়েছে 🌸" + (myProfile.username ? " তোমার ইউজারনেম: @"+myProfile.username : ""));
};

// ---------- লিংক কপি ----------
$("copyBtn").onclick = async () => {
  try { await navigator.clipboard.writeText($("myLink").value); alert("কপি হয়েছে 🔗"); }
  catch { $("myLink").select(); document.execCommand("copy"); alert("কপি হয়েছে 🔗"); }
};

// ---------- মেসেজ পাঠানোর পেজ ----------
async function resolveUserKey(key){
  const k = cleanUsername(decodeURIComponent(key || ""));
  if (validUsername(k)) {
    const u = await getDoc(doc(db, "usernames", k));
    if (u.exists()) return u.data().uid;
  }
  return key; // পুরনো UID লিংকও চলবে
}
async function openSendPage(){
  targetUid = await resolveUserKey(target);
  if (!targetUid || targetUid === me) return;
  const t = await getDoc(doc(db, "users", targetUid));
  if (!t.exists()) return;
  const d = t.data();
  $("toName").textContent = (d.nick || "") + (d.username ? " (@" + d.username + ")" : "") + " কে মেসেজ পাঠাও 💌";
  $("sendPage").classList.add("on"); if($("mainApp")) $("mainApp").style.display="none";
}
$("sendBtn").onclick = async () => {
  const text = $("msgText").value.trim();
  if (!targetUid) return alert("This link is not valid");
  if (!text) return alert("কিছু লেখো");
  let hidden = $("hideMe").checked;
  if (hidden) {
    const s = await getDoc(doc(db, "users", me));
    const until = s.data().senderUntil;
    if (!until || until.toMillis() < Date.now()) {
      alert("Become a premium sender (20 TK) to keep your name hidden. Get it from Settings.");
      return;
    }
  }
  await addDoc(collection(db, "messages"), {
    to: targetUid, from: me, fromName: hidden ? "🙈 Hidden" : ($("senderName").value.trim() || "অজানা"),
    text, anim: $("animPick").value, hidden, createdAt: serverTimestamp()
  });
  play($("animPick").value);
  $("msgText").value = "";
  alert("পাঠানো হয়েছে 💌");
};

// পরের অংশে বাকি ফিচার আসবে
export { db, auth, me, myProfile, play, $, doc, getDoc, setDoc, addDoc, updateDoc, collection, query, where, orderBy, limit, onSnapshot, serverTimestamp, ADMIN_UID, AVATARS };
import { arrayUnion, arrayRemove, increment, deleteDoc, Timestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const esc = (s) => { const d = document.createElement("div"); d.textContent = s ?? ""; return d.innerHTML.replace(/"/g,"&quot;"); };
let isRecvSub = false;
let room = "global";
let unsubChat = null;
let played = false;

window.startMain = async function(){
  const s = await getDoc(doc(db, "users", me));
  const d = s.data() || {};
  isRecvSub = !!(d.receiverUntil && d.receiverUntil.toMillis() > Date.now());
  loadInbox(); loadPolls(); loadChat(); buildLocationBtn(); loadGroups();
  checkAdmin();
};

// ---------- ইনবক্স ----------
function loadInbox(){
  onSnapshot(query(collection(db, "messages"), where("to", "==", me), limit(100)), (snap) => {
    const rows = snap.docs.map((x) => ({ id: x.id, ...x.data() }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    const box = $("inboxList"); box.innerHTML = "";
    const seen = JSON.parse(localStorage.getItem("seen") || "[]");
    const blocked=JSON.parse(localStorage.getItem("blocked")||"[]");
    rows.filter(m=>!blocked.includes(m.from)).forEach((m) => {
      const name = m.hidden ? "🙈 গোপন" : (isRecvSub ? "👤 " + esc(m.fromName) : "🔒 নাম দেখতে সাবস্ক্রিপশন লাগবে");
      const div = document.createElement("div"); div.className = "msg";
      div.innerHTML = `<b>${name}</b><p>${esc(m.text)}</p>`;
      const hb=document.createElement("button"); hb.className="small"; hb.textContent="💡 Hint";
      hb.onclick=()=>{ if(isRecvSub){ const n=m.fromName||"অজানা"; alert("💡 Hint: নাম শুরু '"+n[0]+"' দিয়ে, নামে "+n.length+"টা অক্ষর"); } else alert("🔒 Hint দেখতে সাবস্ক্রিপশন লাগবে"); };
      div.appendChild(hb);
      const ib=document.createElement("button"); ib.className="small"; ib.textContent="📸 Reply to Instagram";
      ib.onclick=()=>makeReplyImage(m); div.appendChild(ib);
      const rb=document.createElement("button"); rb.className="small"; rb.textContent="🚩 Report";
      rb.onclick=async()=>{ await addDoc(collection(db,"reports"),{msgId:m.id,uid:m.from,by:me,text:m.text,createdAt:serverTimestamp()}); alert("Report গেছে 🚩"); };
      div.appendChild(rb);
      const bb=document.createElement("button"); bb.className="small"; bb.textContent="🚫 Block";
      bb.onclick=()=>{ const bl=JSON.parse(localStorage.getItem("blocked")||"[]"); bl.push(m.from); localStorage.setItem("blocked",JSON.stringify(bl)); div.remove(); alert("Block করা হয়েছে 🚫"); };
      div.appendChild(bb);
      if (isRecvSub) {
        const b = document.createElement("button"); b.className = "small"; b.textContent = "↩️ রিপ্লাই";
        b.onclick = () => reply(m); div.appendChild(b);
      }
      box.appendChild(div);
      if (!seen.includes(m.id)) { seen.push(m.id); if (!played) { played = true; play(m.anim); }
        if (window.Notification && Notification.permission==="granted") new Notification("ফিসফাস 💌",{body:"নতুন anonymous মেসেজ আসছে!"}); }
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
      const pic = m.photo ? `<img src="${esc(m.photo)}" width="28" height="28" style="border-radius:50%">` : `<span class="avatar">${esc(m.avatar || "👤")}</span>`;
      div.innerHTML = `${pic}<b>${esc(m.nick)}${m.username ? " <small>@" + esc(m.username) + "</small>" : ""}</b>` + (m.replyToText ? `<div class="quote">↩️ ${esc(m.replyToText)}</div>` : "") + renderText(m.text);
      const rp=document.createElement("button"); rp.className="small"; rp.textContent="↩️ Reply";
      rp.onclick=()=>{ window._replyTo={nick:m.nick,text:m.text.slice(0,80)}; $("chatText").placeholder="Reply to "+m.nick+"..."; $("chatText").focus(); };
      div.appendChild(rp);
      if(m.username){ const mn=document.createElement("button"); mn.className="small"; mn.textContent="@ Mention";
        mn.onclick=()=>{ $("chatText").value="@"+m.username+" "+$("chatText").value; $("chatText").focus(); }; div.appendChild(mn); }
      if (m.uid !== me) {
        const r = document.createElement("button"); r.className = "small"; r.textContent = "Report";
        r.onclick = async () => { await addDoc(collection(db, "reports"), { room, msgId: x.id, text: m.text, by: me, uid: m.uid, createdAt: serverTimestamp() }); alert("Report sent"); };
        const bl = document.createElement("button"); bl.className = "small"; bl.textContent = "Block";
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
  const isVoice=text.startsWith("voice:");
  await addDoc(collection(db, "rooms", room, "msgs"), { uid: me, nick: myProfile.nick || "বন্ধু", username: myProfile.username || null, avatar: myProfile.avatar || "👤", photo: myProfile.photo || null, text: isVoice?text:text.trim().slice(0,500), replyToText: window._replyTo? (window._replyTo.nick+": "+window._replyTo.text):null, createdAt: serverTimestamp() });
  window._replyTo=null; $("chatText").placeholder="Message...";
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
  await addDoc(collection(db, "payments"), { uid: me, username: myProfile.username||null, nick: myProfile.nick||null, amount: $("planPick").value==="sender10"?20:50, plan: $("planPick").value, trx, status: "pending", createdAt: serverTimestamp() });
  $("trxId").value = ""; alert("জমা হয়েছে। যাচাইয়ের পর চালু হবে 💎");
};

// ---------- তোমার অ্যাডমিন অনুমোদন ----------
function loadAdmin(){
  const box = document.createElement("div"); box.className = "card"; box.innerHTML = "<h3>👑 Admin Panel</h3><input id=\"grantEmail\" placeholder=\"Gmail to give admin power\"><button id=\"grantBtn\" class=\"small\">👑 Give admin power</button><div id=\"adminList\"></div><p id=\"adminStats\"></p><h4>💎 Payments</h4><div id=\"payList\"></div><h4>🚩 Reports</h4><div id=\"repList\"></div><h4>👥 Users</h4><div id=\"userList\"></div>";
  if(document.getElementById("adminPanel")) return; box.id="adminPanel"; $("setPage").prepend(box);
  onSnapshot(query(collection(db, "payments"), where("status", "==", "pending")), (snap) => {
    const list = $("payList"); list.innerHTML = "";
    snap.docs.forEach((x) => {
      const p = x.data(); const row = document.createElement("div"); row.className = "msg";
      row.innerHTML = `<b>@${esc(p.username||"-")}</b> ${esc(p.amount||(p.plan==="sender10"?20:50))} TK (${esc(p.plan)}) — Trx ${esc(p.trx)} `;
      const ok = document.createElement("button"); ok.className = "small"; ok.textContent = "✅ অনুমোদন";
      ok.onclick = async () => {
        const field = p.plan === "sender10" ? "senderUntil" : "receiverUntil";
        await updateDoc(doc(db, "users", p.uid), { [field]: Timestamp.fromMillis(Date.now() + 30 * 24 * 3600 * 1000) });
        await updateDoc(doc(db, "payments", x.id), { status: "approved" });
      };
      row.appendChild(ok); list.appendChild(row);
    });
    if(snap.size && Notification.permission==="granted") new Notification("Fisfash 💎",{body:snap.size+" subscription payment waiting"});
  });
  $("grantBtn").onclick=async()=>{ const em=$("grantEmail").value.trim().toLowerCase();
    if(!em.includes("@")) return alert("Write a Gmail");
    await setDoc(doc(db,"admins",em),{grantedBy:auth.currentUser.email,createdAt:serverTimestamp()});
    alert("👑 Admin power given to "+em); $("grantEmail").value=""; };
  onSnapshot(collection(db,"admins"),(snap)=>{ const el=$("adminList"); if(el) el.innerHTML=snap.docs.map(x=>"<p class=\"hint\">👑 "+esc(x.id)+"</p>").join(""); });
  onSnapshot(collection(db,"users"),(snap)=>{
    const st=$("adminStats"); if(st) st.textContent="Total users: "+snap.size;
    const list=$("userList"); if(!list) return; list.innerHTML="";
    snap.docs.forEach(x=>{ const u=x.data(); const row=document.createElement("div"); row.className="msg";
      row.innerHTML=`<b>@${esc(u.username||"-")}</b> ${esc(u.nick||"")} ${u.banned?"🚫 banned":""}`;
      const sel=document.createElement("select"); sel.innerHTML='<option value="1">1 month</option><option value="2">2 months</option><option value="3">3 months</option><option value="4">4 months</option><option value="6">6 months</option><option value="12">12 months</option>';
      const gift=document.createElement("button"); gift.className="small"; gift.textContent="🎁 Give subscription";
      gift.onclick=async()=>{ const m=Number(sel.value); const until=Timestamp.fromMillis(Date.now()+m*30*24*3600*1000);
        await updateDoc(doc(db,"users",x.id),{receiverUntil:until,senderUntil:until}); alert("🎁 "+m+" month given to @"+(u.username||x.id)); };
      row.appendChild(sel); row.appendChild(gift);
      if(x.id!==me){ const b=document.createElement("button"); b.className="small"; b.textContent=u.banned?"Unban":"Ban ID";
        b.onclick=()=>updateDoc(doc(db,"users",x.id),{banned:!u.banned}); row.appendChild(b); }
      list.appendChild(row); });
  });
  onSnapshot(collection(db,"reports"),(snap)=>{
    const list=$("repList"); if(!list) return; list.innerHTML=snap.size?"":"No reports";
    snap.docs.forEach(x=>{ const r=x.data(); const row=document.createElement("div"); row.className="msg";
      row.innerHTML=`<p>${esc(r.text||"")}</p><small>by ${esc(r.by||"")} · reported ${esc(r.uid||"")}</small>`;
      const ban=document.createElement("button"); ban.className="small"; ban.textContent="Ban reported ID";
      ban.onclick=()=>r.uid&&updateDoc(doc(db,"users",r.uid),{banned:true});
      const del=document.createElement("button"); del.className="small"; del.textContent="Dismiss";
      del.onclick=()=>deleteDoc(doc(db,"reports",x.id));
      row.appendChild(ban); row.appendChild(del); list.appendChild(row); });
  });
}


// ---------- গ্রুপ ----------
// ডেটা: groups/{groupId} = { name, owner, members:[uid...], pending:[uid...], createdAt }
//       groups/{groupId}/msgs/{msgId} = { uid, nick, avatar, photo, text, createdAt }
let currentGroup = null;   // এখন খোলা গ্রুপের আইডি
let unsubInvites = null;
let unsubMyGroups = null;
let unsubGroupMsgs = null;

// গ্রুপ বানানো: নাম + আরও কমপক্ষে দুজনের আইডি লাগবে
$("grpMake").onclick = async () => {
  const name = $("grpName").value.trim();
  const raw = [...new Set($("grpIds").value.split(/[\s,]+/).map((x) => x.trim()).filter(Boolean))];
  if (!name) return alert("গ্রুপের নাম লেখো 👥");
  const resolved = [];
  for (const item of raw) {
    const uid = await resolveUserKey(item.replace(/^@+/,""));
    if (uid && uid !== me && !resolved.includes(uid)) resolved.push(uid);
  }
  const ids = [...new Set([...resolved, ...grpSelected.map(u=>u.uid)])];
  if (ids.length < 2) return alert("আরও কমপক্ষে দুজনের সঠিক ইউজারনেম (@name) বা আইডি দাও");
  await addDoc(collection(db, "groups"), {
    name, owner: me, members: [me], pending: ids, createdAt: serverTimestamp()
  });
  $("grpName").value = ""; $("grpIds").value = ""; grpSelected=[]; renderSelected();
  alert("গ্রুপ বানানো হয়েছে 👥 আমন্ত্রণ পাঠানো হয়েছে 💌");
};

function loadGroups(){
  // আমন্ত্রণ: যেসব গ্রুপে আমার আইডি pending-এ আছে
  if (unsubInvites) unsubInvites();
  unsubInvites = onSnapshot(query(collection(db, "groups"), where("pending", "array-contains", me)), (snap) => {
    const box = $("grpInvites"); box.innerHTML = "";
    if (snap.empty) { box.innerHTML = '<div class="empty">📨 কোনো আমন্ত্রণ নেই</div>'; return; }
    snap.docs.forEach((x) => {
      const g = x.data();
      const div = document.createElement("div"); div.className = "msg";
      div.innerHTML = `<b>👥 ${esc(g.name)}</b><p>${(g.members || []).length} জন আছে, তোমাকে ডেকেছে 💌</p>`;
      const yes = document.createElement("button"); yes.className = "small"; yes.textContent = "✅ যোগ দাও";
      yes.onclick = async () => {
        await updateDoc(doc(db, "groups", x.id), { members: arrayUnion(me), pending: arrayRemove(me) });
        alert("গ্রুপে যোগ দিলে 🎉");
      };
      const no = document.createElement("button"); no.className = "small"; no.textContent = "❌ না";
      no.onclick = async () => {
        await updateDoc(doc(db, "groups", x.id), { pending: arrayRemove(me) });
      };
      div.appendChild(yes); div.appendChild(no); box.appendChild(div);
    });
  });

  // আমার গ্রুপ: যেসব গ্রুপে আমি member
  if (unsubMyGroups) unsubMyGroups();
  unsubMyGroups = onSnapshot(query(collection(db, "groups"), where("members", "array-contains", me)), (snap) => {
    const box = $("grpList"); box.innerHTML = "";
    if (snap.empty) { box.innerHTML = '<div class="empty">👥 এখনো কোনো গ্রুপ নেই</div>'; return; }
    snap.docs.forEach((x) => {
      const g = x.data();
      const div = document.createElement("div"); div.className = "msg";
      div.innerHTML = `<b>👥 ${esc(g.name)}</b><p>${(g.members || []).length} জন সদস্য</p>`;
      const open = document.createElement("button"); open.className = "small"; open.textContent = "চ্যাট খুলো 💬";
      open.onclick = () => openGroup(x.id, g.name);
      div.appendChild(open); box.appendChild(div);
    });
  });
}

function openGroup(groupId, groupName){
  currentGroup = groupId;
  $("grpChatBox").style.display = "block";
  $("grpTitle").textContent = "👥 " + groupName;
  if (unsubGroupMsgs) unsubGroupMsgs();
  unsubGroupMsgs = onSnapshot(
    query(collection(db, "groups", groupId, "msgs"), orderBy("createdAt", "desc"), limit(60)),
    (snap) => {
      const box = $("grpMsgs"); box.innerHTML = "";
      if (snap.empty) {
        box.innerHTML = '<div class="empty">💬 এখনো কোনো মেসেজ নেই, প্রথমটা তুমি লেখো!</div>';
        return;
      }
      snap.docs.reverse().forEach((x) => {
        const m = x.data();
        const div = document.createElement("div");
        div.className = "msg" + (m.uid === me ? " mine" : "");
        const pic = m.photo
          ? `<img src="${esc(m.photo)}" width="28" height="28" style="border-radius:50%">`
          : `<span class="avatar">${esc(m.avatar || "👤")}</span>`;
        div.innerHTML = `${pic}<b>${esc(m.nick)}${m.username ? " <small>@" + esc(m.username) + "</small>" : ""}</b>` + (m.replyToText ? `<div class="quote">↩️ ${esc(m.replyToText)}</div>` : "") + renderText(m.text);
        const rp=document.createElement("button"); rp.className="small"; rp.textContent="↩️ Reply";
        rp.onclick=()=>{ window._grpReplyTo={nick:m.nick,text:m.text.slice(0,80)}; $("grpText").placeholder="Reply to "+m.nick+"..."; $("grpText").focus(); };
        div.appendChild(rp);
        if(m.username){ const mn=document.createElement("button"); mn.className="small"; mn.textContent="@ Mention";
          mn.onclick=()=>{ $("grpText").value="@"+m.username+" "+$("grpText").value; $("grpText").focus(); }; div.appendChild(mn); }
        box.appendChild(div);
      });
      box.scrollTop = box.scrollHeight;
    }
  );
  $("grpChatBox").scrollIntoView({ behavior: "smooth" });
}

async function sendGroupMsg(){
  if (!currentGroup) return alert("আগে একটা গ্রুপ খুলো 👥");
  const text = $("grpText").value.trim();
  if (!text) return;
  await addDoc(collection(db, "groups", currentGroup, "msgs"), {
    uid: me, nick: myProfile.nick || "বন্ধু", username: myProfile.username || null, avatar: myProfile.avatar || "👤",
    photo: myProfile.photo || null, text: text.slice(0, 500), replyToText: window._grpReplyTo? (window._grpReplyTo.nick+": "+window._grpReplyTo.text):null, createdAt: serverTimestamp()
  });
  window._grpReplyTo=null; $("grpText").placeholder="Message...";
  $("grpText").value = "";
}
$("grpSend").onclick = sendGroupMsg;
$("grpText").addEventListener("keydown", (e) => { if (e.key === "Enter") sendGroupMsg(); });

// ---------- Reply ছবি (story) ----------
function makeReplyImage(m){
  const replyText = prompt("Write your reply for the story") || "";
  const pick = prompt("Choose story style: 1 Black&White, 2 Pinkish, 3 Lavender, 4 Dark","1") || "1";
  const styles={
    "1":{a:"#111111",b:"#444444",card:"#ffffff",ink:"#111111",accent:"#111111",emoji:"🖤"},
    "2":{a:"#ff8fab",b:"#ffc2d4",card:"#ffffff",ink:"#7a1f3d",accent:"#ff5c8a",emoji:"🌸"},
    "3":{a:"#a78bfa",b:"#ddd0ff",card:"#ffffff",ink:"#33254d",accent:"#7c5cd6",emoji:"💜"},
    "4":{a:"#0f0f1a",b:"#23233a",card:"#1c1c2e",ink:"#f5f5f5",accent:"#ff8fab",emoji:"🌙"}
  };
  const st=styles[pick.trim()]||styles["1"];
  const c=document.createElement("canvas"); c.width=1080; c.height=1920;
  const x=c.getContext("2d");
  const g=x.createLinearGradient(0,0,0,1920); g.addColorStop(0,st.a); g.addColorStop(1,st.b);
  x.fillStyle=g; x.fillRect(0,0,1080,1920);
  x.fillStyle=st.ink==="#111111"?"#fff":"#fff"; x.textAlign="center";
  x.font="bold 72px sans-serif"; x.fillText(st.emoji+" Fisfash 💌",540,230);
  x.fillStyle=st.card; x.beginPath(); x.roundRect(90,340,900,640,56); x.fill();
  x.fillStyle=st.accent; x.font="bold 40px sans-serif"; x.fillText("anonymous message",540,430);
  x.fillStyle=st.ink; x.font="52px sans-serif";
  const wrap=(t,y)=>{ const words=String(t).split(" "); let line="",yy=y;
    for(const w of words){ if((line+" "+w).length>24){ x.fillText(line,540,yy); yy+=70; line=w; } else line=line?line+" "+w:w; }
    x.fillText(line,540,yy); return yy; };
  wrap(m.text,540);
  if(replyText){ x.fillStyle="#fff"; x.font="bold 60px sans-serif"; wrap(replyText,1180); }
  x.fillStyle="#fff"; x.font="46px sans-serif";
  x.fillText("Send me an anonymous message 👇",540,1660);
  x.font="bold 44px sans-serif"; x.fillText($("myLink").value.replace("https://",""),540,1750);
  c.toBlob(async(blob)=>{
    const file=new File([blob],"fisfash-reply.png",{type:"image/png"});
    if(navigator.canShare && navigator.canShare({files:[file]})){
      try{ await navigator.share({files:[file],title:"Fisfash",text:"Send me an anonymous message 💌 "+$("myLink").value}); return; }catch(e){}
    }
    if(navigator.share){ try{ await navigator.share({files:[file],title:"Fisfash"}); return; }catch(e){} }
    alert("Tap Share and choose Instagram Story 📸");
  },"image/png");
}
// ---------- UID / @username Search (গ্রুপে add) ----------
let grpSelected=[];
function renderSelected(){
  const box=$("grpSelected"); if(!box) return;
  box.innerHTML=grpSelected.length? "<b>✅ Add করা:</b> "+grpSelected.map(u=>esc(u.label)).join(", ") : "";
}
if($("grpSearchBtn")) $("grpSearchBtn").onclick=async()=>{
  const q=$("grpSearch").value.trim().replace(/^@+/,"");
  const box=$("grpSearchResult"); box.innerHTML="খুঁজতেছি... 🔍";
  if(!q) return box.innerHTML="UID বা @username লেখো";
  const uid=await resolveUserKey(q);
  if(!uid) return box.innerHTML="❌ পাওয়া যায়নি। UID/@username ঠিক আছে কিনা দেখো";
  if(uid===me) return box.innerHTML="এটা তুমি নিজেই 😄";
  let label="@"+q;
  try{ const u=await getDoc(doc(db,"users",uid)); const d=u.data()||{};
    label=(d.nick||"বন্ধু")+(d.username?" (@"+d.username+")":""); }catch(e){}
  box.innerHTML="";
  const div=document.createElement("div"); div.className="msg";
  div.innerHTML="<b>"+esc(label)+"</b><p>"+esc(uid)+"</p>";
  const b=document.createElement("button"); b.className="small"; b.textContent="➕ গ্রুপে Add";
  b.onclick=()=>{ if(!grpSelected.find(u=>u.uid===uid)) grpSelected.push({uid,label});
    renderSelected(); alert(label+" add হয়েছে ✅ আরও search করে add করো, তারপর গ্রুপ বানাও"); };
  div.appendChild(b); box.appendChild(div);
};

// ---------- Language (default English) ----------
const I18N = {
"নাম গোপন রেখে মনের কথা বলো 💌":{en:"Say it anonymously 💌",hi:"बिना नाम बताए दिल की बात कहो 💌",ur:"نام چھپا کر دل کی بات کہو 💌",ar:"قل ما في قلبك دون اسم 💌",es:"Di lo que sientes en anonimato 💌"},
"হোম":{en:"Home",hi:"होम",ur:"ہوم",ar:"الرئيسية",es:"Inicio"},
"ইনবক্স":{en:"Inbox",hi:"इनबॉक्स",ur:"ان باکس",ar:"الوارد",es:"Bandeja"},
"চ্যাট":{en:"Chat",hi:"चैट",ur:"چیٹ",ar:"الدردشة",es:"Chat"},
"পোল":{en:"Polls",hi:"पोल",ur:"پول",ar:"استطلاعات",es:"Encuestas"},
"গ্রুপ":{en:"Groups",hi:"ग्रुप",ur:"گروپس",ar:"المجموعات",es:"Grupos"},
"সেটিংস":{en:"Settings",hi:"सेटिंग्स",ur:"ترتیبات",ar:"الإعدادات",es:"Ajustes"},
"⚙️ সেটিংস":{en:"⚙️ Settings",hi:"⚙️ सेटिंग्स",ur:"⚙️ ترتیبات",ar:"⚙️ الإعدادات",es:"⚙️ Ajustes"},
"তোমার লিংক 🔗":{en:"Your Link 🔗",hi:"आपका लिंक 🔗",ur:"آپ کا لنک 🔗",ar:"رابطك 🔗",es:"Tu enlace 🔗"},
"কপি করো":{en:"Copy",hi:"कॉपी करो",ur:"کاپی کرو",ar:"نسخ",es:"Copiar"},
"লিংকটা ইনস্টাগ্রামে বায়োতে বা স্টোরিতে দাও।":{en:"Put this link in your Instagram bio or story.",hi:"इस लिंक को Instagram bio या story में लगाओ।",ur:"یہ لنک Instagram bio یا story میں لگاؤ۔",ar:"ضع هذا الرابط في بايو أو ستوري إنستغرام.",es:"Pon este enlace en tu bio o historia de Instagram."},
"📥 তোমার মেসেজ":{en:"📥 Your Messages",hi:"📥 आपके संदेश",ur:"📥 آپ کے پیغامات",ar:"📥 رسائلك",es:"📥 Tus mensajes"},
"🌍 গ্লোবাল চ্যাট":{en:"🌍 Global Chat",hi:"🌍 ग्लोबल चैट",ur:"🌍 گلوبل چیٹ",ar:"🌍 الدردشة العامة",es:"🌍 Chat global"},
"পাঠাও":{en:"Send",hi:"भेजो",ur:"بھیجو",ar:"إرسال",es:"Enviar"},
"পাঠাও 💌":{en:"Send 💌",hi:"भेजो 💌",ur:"بھیجو 💌",ar:"إرسال 💌",es:"Enviar 💌"},
"মেসেজ পাঠাও":{en:"Send a message",hi:"संदेश भेजो",ur:"پیغام بھیجو",ar:"أرسل رسالة",es:"Enviar un mensaje"},
"🗳️ নতুন পোল":{en:"🗳️ New Poll",hi:"🗳️ नया पोल",ur:"🗳️ نیا پول",ar:"🗳️ استطلاع جديد",es:"🗳️ Nueva encuesta"},
"পোল বানাও":{en:"Create Poll",hi:"पोल बनाओ",ur:"پول بناؤ",ar:"إنشاء استطلاع",es:"Crear encuesta"},
"👥 নতুন গ্রুপ":{en:"👥 New Group",hi:"👥 नया ग्रुप",ur:"👥 نیا گروپ",ar:"👥 مجموعة جديدة",es:"👥 Nuevo grupo"},
"গ্রুপ বানাও":{en:"Create Group",hi:"ग्रुप बनाओ",ur:"گروپ بناؤ",ar:"إنشاء مجموعة",es:"Crear grupo"},
"আমার গ্রুপ":{en:"My Groups",hi:"मेरे ग्रुप",ur:"میرے گروپس",ar:"مجموعاتي",es:"Mis grupos"},
"📨 আমন্ত্রণ":{en:"📨 Invitations",hi:"📨 आमंत्रण",ur:"📨 دعوتیں",ar:"📨 الدعوات",es:"📨 Invitaciones"},
"সেভ করো":{en:"Save",hi:"सेव करो",ur:"محفوظ کرو",ar:"حفظ",es:"Guardar"},
"থিম বেছে নাও":{en:"Choose a theme",hi:"थीम चुनो",ur:"تھیم چنو",ar:"اختر المظهر",es:"Elige un tema"},
"💎 সাবস্ক্রিপশন":{en:"💎 Subscription",hi:"💎 सब्सक्रिप्शन",ur:"💎 سبسکرپشن",ar:"💎 الاشتراك",es:"💎 Suscripción"},
"জমা দাও":{en:"Submit",hi:"जमा करो",ur:"جمع کرو",ar:"إرسال",es:"Enviar"},
"আইডি কপি করো":{en:"Copy ID",hi:"ID कॉपी करो",ur:"ID کاپی کرو",ar:"نسخ المعرف",es:"Copiar ID"},
"সবার ঘর":{en:"Everyone",hi:"सबके लिए",ur:"سب کے لیے",ar:"للجميع",es:"Para todos"},
"ঢাকা":{en:"Dhaka",hi:"ढाका",ur:"ڈھاکہ",ar:"دكا",es:"Daca"},
"চট্টগ্রাম":{en:"Chattogram",hi:"चटगाँव",ur:"چٹاگانگ",ar:"شيتاغونغ",es:"Chattogram"},
"সিলেট":{en:"Sylhet",hi:"सिलहट",ur:"سلہٹ",ar:"سيلهيت",es:"Sylhet"},
"অন্য এলাকা":{en:"Other areas",hi:"अन्य क्षेत्र",ur:"دیگر علاقے",ar:"مناطق أخرى",es:"Otras zonas"},
};
function applyLang(lang){
  localStorage.setItem("lang", lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = (lang==="ur"||lang==="ar") ? "rtl" : "ltr";
  const walk=document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes=[]; while(walk.nextNode()) nodes.push(walk.currentNode);
  nodes.forEach(n=>{
    if(!n.__bn) n.__bn=n.nodeValue;
    const key=n.__bn.trim();
    if(I18N[key]) n.nodeValue = n.__bn.replace(key, lang==="bn" ? key : (I18N[key][lang]||I18N[key].en));
  });
  const sel=$("langPick"); if(sel) sel.value=lang;
}
applyLang(localStorage.getItem("lang") || "en");
if($("langPick")) $("langPick").onchange=(e)=>applyLang(e.target.value);

// ---------- Wallpaper themes ----------
function setBg(src){
  if(src){ document.body.style.backgroundImage=`linear-gradient(rgba(0,0,0,.25),rgba(0,0,0,.25)),url(${src})`; document.body.classList.add("has-bg"); }
  else { document.body.style.backgroundImage=""; document.body.classList.remove("has-bg"); }
  localStorage.setItem("bg",src||"");
}
setBg(localStorage.getItem("bg")||"");
document.querySelectorAll("[data-bg-pick]").forEach(b=>b.onclick=()=>setBg(b.dataset.bgPick));

// ---------- Share + Notification permission + first username ----------
if($("shareBtn")) $("shareBtn").onclick=async()=>{
  const url=$("myLink").value;
  if(navigator.share){ try{ await navigator.share({title:"ফিসফাস",text:"আমাকে anonymous মেসেজ পাঠাও 💌",url}); }catch(e){} }
  else { await navigator.clipboard.writeText(url); alert("কপি হয়েছে 🔗"); }
};
if(window.Notification && Notification.permission==="default"){
  const nb=document.createElement("button"); nb.className="small"; nb.textContent="🔔 নতুন মেসেজের notification চালু করো";
  nb.onclick=async()=>{ await Notification.requestPermission(); nb.remove(); };
  const card=document.querySelector("#inboxPage .card"); if(card) card.appendChild(nb);
}
setTimeout(()=>{
  if(myProfile && !myProfile.username && !localStorage.getItem("askedUsername")){
    localStorage.setItem("askedUsername","1");
    if(confirm("তোমার @username বানাও — তাহলে তোমার লিংক হবে ?u=@তোমারনাম। এখন বানাবে?")){
      document.querySelector('[data-p="setPage"]')?.click();
      setTimeout(()=>$("username")?.focus(),300);
    }
  }
},2500);
// ---------- Full English default: translate dynamic Bengali strings ----------
const PHRASES=[
["🔒 Hint দেখতে সাবস্ক্রিপশন লাগবে","🔒 Subscription needed to see the hint"],
["🔒 নাম দেখতে সাবস্ক্রিপশন লাগবে","🔒 Subscription needed to see the name"],
["💡 Hint: নাম শুরু '","💡 Hint: name starts with '"],
["' দিয়ে, নামে ","', name has "],
["টা অক্ষর"," letters"],
["সেভ হয়েছে 🌸","Saved 🌸"],[" তোমার ইউজারনেম: @"," Your username: @"],
["কপি হয়েছে 🔗","Copied 🔗"],["পাঠানো হয়েছে 💌","Sent 💌"],["রিপ্লাই গেছে 💌","Reply sent 💌"],
["আগে মেসেজ লেখো 💌","Write a message first 💌"],["নিজেকে মেসেজ পাঠানো যাবে না 😄","You cannot message yourself 😄"],
["এই ইউজার পাওয়া যায়নি","User not found"],[" কে মেসেজ পাঠাও 💌"," — send a message 💌"],
["অজানা","Unknown"],["বন্ধু","Friend"],["🙈 গোপন","🙈 Hidden"],
["↩️ রিপ্লাই","↩️ Reply"],["🖼️ Reply ছবি","🖼️ Reply Image"],
["Report গেছে 🚩","Report sent 🚩"],["Block করা হয়েছে 🚫","Blocked 🚫"],
["তোমার রিপ্লাই লেখো","Write your reply"],["ছবিতে তোমার reply লেখো","Write your reply on the image"],
["ছবি download হয়েছে 🖼️ Instagram story-তে দাও","Image downloaded 🖼️ Post it on your Instagram story"],
["আমাকে anonymous মেসেজ পাঠাও 👇","Send me an anonymous message 👇"],
["আমাকে anonymous মেসেজ পাঠাও 💌","Send me an anonymous message 💌"],
["🌸 ফিসফাস 💌","🌸 Fisfash 💌"],["ফিসফাস","Fisfash"],
["নতুন anonymous মেসেজ আসছে!","New anonymous message!"],
["🔔 নতুন মেসেজের notification চালু করো","🔔 Turn on new-message notifications"],
["তোমার @username বানাও — তাহলে তোমার লিংক হবে ?u=@তোমারনাম। এখন বানাবে?","Create your @username so your link becomes ?u=@yourname. Create now?"],
["ইউজারনেম ঠিক না। ৩–২০ অক্ষর, ছোট হাতের ইংরেজি/সংখ্যা/_/. দাও, যেমন @griffith_07","Invalid username. Use 3-20 chars: lowercase letters/numbers/_/. e.g. @griffith_07"],
[" নামটা অন্য কেউ আগেই নিয়েছে। আলাদা নাম দাও।"," is already taken. Choose a different name."],
["ইউজারনেম সেভ হয়নি। Firestore rules-এ usernames collection allow আছে কিনা দেখো।","Username not saved. Check Firestore rules allow the usernames collection."],
["গ্রুপের নাম লেখো 👥","Write a group name 👥"],
["আরও কমপক্ষে দুজনের সঠিক ইউজারনেম (@name) বা আইডি দাও","Add at least two valid usernames (@name) or IDs"],
["গ্রুপ বানানো হয়েছে 👥 আমন্ত্রণ পাঠানো হয়েছে 💌","Group created 👥 Invitations sent 💌"],
["আগে একটা গ্রুপ খুলো 👥","Open a group first 👥"],
["UID বা @username লেখো","Write a UID or @username"],["খুঁজতেছি... 🔍","Searching... 🔍"],
["❌ পাওয়া যায়নি। UID/@username ঠিক আছে কিনা দেখো","❌ Not found. Check the UID/@username"],
["এটা তুমি নিজেই 😄","That is you 😄"],["➕ গ্রুপে Add","➕ Add to Group"],
[" add হয়েছে ✅ আরও search করে add করো, তারপর গ্রুপ বানাও"," added ✅ Search and add more, then create the group"],
["<b>✅ Add করা:</b> ","<b>✅ Added:</b> "],
["✅ যোগ দাও","✅ Join"],["❌ না","❌ No"],["✅ অনুমোদন","✅ Approve"],
["👑 অ্যাডমিন: পেমেন্ট","👑 Admin: Payments"],
["সঠিক ট্রানজেকশন আইডি দাও","Enter a valid transaction ID"],
["জমা হয়েছে। যাচাইয়ের পর চালু হবে 💎","Submitted. It will activate after verification 💎"],
["কাকে নমিনেট করবে?","Who will you nominate?"],["➕ নমিনেট করো","➕ Nominate"],["ভোট","Vote"],
["📍 আমার লোকেশন শেয়ার করো","📍 Share my location"],
["তোমার বর্তমান লোকেশন এই চ্যাটে সবাই দেখতে পাবে। শেয়ার করবে?","Everyone in this chat will see your current location. Share?"],
["লোকেশনের অনুমতি পাওয়া যায়নি","Location permission not granted"],
["অ্যানিমেশন: birds, bear, roses, flowers, panda, hearts","Animation: birds, bear, roses, flowers, panda, hearts"],
["নাম গোপন রাখব","Keep my name hidden"],["গোপন","Hidden"],
["সাবস্ক্রিপশন","Subscription"],["ইনবক্স","Inbox"],["সেটিংস","Settings"],["গ্রুপ","Group"],["চ্যাট","Chat"],["পোল","Poll"],["হোম","Home"],
["পাঠাও","Send"],["কপি করো","Copy"],["সেভ করো","Save"],["জমা দাও","Submit"],
["তোমার লিংক","Your Link"],["আমার আইডি","My ID"],["আমার গ্রুপ","My Groups"],["আমন্ত্রণ","Invitations"],
["নতুন গ্রুপ","New Group"],["নতুন পোল","New Poll"],["গ্লোবাল চ্যাট","Global Chat"],["তোমার মেসেজ","Your Messages"],
["থিম বেছে নাও","Choose a theme"],["বিকাশ","bKash"],["নগদ","Nagad"],["ঢাকা","Dhaka"],["চট্টগ্রাম","Chattogram"],["সিলেট","Sylhet"],["অন্য এলাকা","Other areas"],["সবার ঘর","Everyone"],
["নাম গোপন রেখে মনের কথা বলো","Say it anonymously"],
["লিংকটা ইনস্টাগ্রামে বায়োতে বা স্টোরিতে দাও।","Put this link in your Instagram bio or story."],
["এখনো কোনো মেসেজ আসেনি","No messages yet"],["তোমার লিংকটা শেয়ার করো!","Share your link!"],
["এখনো কোনো গ্রুপ নেই","No groups yet"],["কোনো আমন্ত্রণ নেই","No invitations"],["এখনো কোনো পোল নেই","No polls yet"],
["উপরে প্রথম পোলটা বানাও!","Create the first poll above!"],["চ্যাট লোড হচ্ছে...","Loading chat..."],
["অ্যাডমিন যাচাই করলে সাবস্ক্রিপশন চালু হবে।","Subscription activates after admin verification."],
["বিকাশ বা নগদে সেন্ড মানি করো:","Send money via bKash or Nagad:"],
["প্রেরক ১০ টাকা (১ মাস): নাম পুরো গোপন।","Become a premium sender — 20 TK (1 month): name fully hidden."],
["প্রাপক ৫০ টাকা (১ মাস): প্রেরকের নাম দেখা ও রিপ্লাই।","Receiver 50 TK (1 month): See normal sender messages."],
["প্রেরক ১০ টাকা","Sender 10 TK"],["প্রাপক ৫০ টাকা","Receiver 50 TK"],
["আমার নাম গোপন রাখব (গোপন সাবস্ক্রিপশন লাগবে)","Keep my name hidden (hidden subscription needed)"],
["মনে রেখো: প্রাপক সাবস্ক্রিপশন নিলে তোমার নাম দেখতে পারে। নাম গোপন রাখতে চাইলে নিচের গোপন অপশনটা নাও।","Remember: if the receiver has a subscription they can see your name. Use the hidden option below to stay hidden."],
["ইউজারনেম (@ দিয়ে, ইনস্টাগ্রামের মতো সবার আলাদা — এক নাম দুজন নিতে পারবে না)","Username (with @, unique like Instagram — no two people can take the same name)"],
["৩–২০ অক্ষর: ছোট হাতের ইংরেজি, সংখ্যা, _ আর . ব্যবহার করা যাবে।","3-20 chars: lowercase letters, numbers, _ and . allowed."],
["আমার আইডি (গ্রুপে যোগ দিতে এটা শেয়ার করো)","My ID (share this to join groups)"],
["আইডি কপি করো","Copy ID"],["মেসেজ পাঠাও","Send a message"],["পোল বানাও","Create Poll"],["গ্রুপ বানাও","Create Group"],
["পাখির ঝাঁক","Birds"],["ভাল্লুকের উঁকি","Bear"],["গোলাপের পাপড়ি","Rose petals"],["ফুলের বৃষ্টি","Flower rain"],["পান্ডা এল","Panda"],["হৃদয়","Hearts"],
["লেখো...","Write..."],["গ্রুপের নাম","Group name"],
["আরও কমপক্ষে দুজনের ইউজারনেম (@name) বা আইডি, কমা বা স্পেস দিয়ে আলাদা করে","At least two usernames (@name) or IDs, separated by comma or space"],
["🔍 UID বা @username দিয়ে search করো","🔍 Search by UID or @username"],
];
function trText(s){
  if(typeof s!=="string") return s;
  if((localStorage.getItem("lang")||"en")==="bn") return s;
  let out=s;
  for(const [bn,en] of PHRASES) out=out.split(bn).join(en);
  return out;
}
const _alert=window.alert.bind(window), _prompt=window.prompt.bind(window), _confirm=window.confirm.bind(window);
window.alert=(m)=>_alert(trText(String(m)));
window.prompt=(m,d)=>_prompt(trText(String(m)),d);
window.confirm=(m)=>_confirm(trText(String(m)));
function trNode(n){
  if(n.nodeType===3){ const t=trText(n.nodeValue); if(t!==n.nodeValue) n.nodeValue=t; }
  if(n.nodeType===1){ ["placeholder","title"].forEach(at=>{ if(n.getAttribute&&n.getAttribute(at)) n.setAttribute(at,trText(n.getAttribute(at))); });
    n.childNodes.forEach(trNode); }
}
trNode(document.body);
new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(trNode))).observe(document.body,{childList:true,subtree:true});
PHRASES.push(
["তোমার নাম বা ডাকনাম","Your name or nickname"],["তোমার প্রশ্ন বা কথা লেখো","Write your question or message"],
["যেমন: কে সবচেয়ে ভালো ছেলে?","e.g. Who is the best boy?"],["কিছু লেখো...","Write something..."],
["আইডি লোড হচ্ছে...","Loading ID..."],["তোমার ডাকনাম","Your nickname"],["ট্রানজেকশন আইডি লেখো","Write transaction ID"],
["ভালো ছেলে","best boy"],["কে সবচেয়ে","Who is the most"]);
trNode(document.body);

// ---------- GIF picker (global chat) ----------

// ---------- Permanent account + logout ----------
function authUI(){
  const el=$("authState"); if(!el||!auth.currentUser) return;
  el.textContent = auth.currentUser.isAnonymous ? "Guest ID — save your account so it never resets" : "Logged in: "+(auth.currentUser.email||"");
}
setInterval(authUI,2000);
if($("authSave")) $("authSave").onclick=async()=>{
  const email=$("authEmail").value.trim(), pass=$("authPass").value;
  if(!email||pass.length<6) return alert("Email and a password of 6+ characters needed");
  try{ await linkWithCredential(auth.currentUser, EmailAuthProvider.credential(email,pass));
    alert("Account saved ✅ Your ID will never reset"); authUI();
  }catch(e){ alert("Could not save: "+(e.code||e.message)); }
};
if($("authLogin")) $("authLogin").onclick=async()=>{
  try{ await signInWithEmailAndPassword(auth,$("authEmail").value.trim(),$("authPass").value);
    alert("Logged in ✅"); location.reload();
  }catch(e){ alert("Login failed: "+(e.code||e.message)); }
};
if($("authLogout")) $("authLogout").onclick=async()=>{
  if(!confirm("Log out?")) return;
  await signOut(auth); localStorage.removeItem("askedUsername"); location.reload();
};

// ---------- Login gate: Gmail + @username fixed ID ----------
function gateCheck(){
  const u=auth.currentUser; const g=$("loginGate"); if(!g) return;
  g.style.display = ((!u || u.isAnonymous) && !target) ? "block" : "none";
}
setInterval(gateCheck,800);
async function claimUsername(uid,name){
  const wanted=cleanUsername(name);
  if(!validUsername(wanted)) throw new Error("Username: 3-20 chars, lowercase/numbers/_/.");
  await runTransaction(db, async(tx)=>{
    const ref=doc(db,"usernames",wanted); const snap=await tx.get(ref);
    if(snap.exists() && snap.data().uid!==uid) throw new Error("@"+wanted+" is already taken");
    tx.set(ref,{uid,createdAt:serverTimestamp()});
    tx.set(doc(db,"users",uid),{username:wanted,email:(auth.currentUser&&auth.currentUser.email)||null},{merge:true});
  });
  return wanted;
}
if($("gateSignup")) $("gateSignup").onclick=async()=>{
  const email=$("suEmail").value.trim(), pass=$("suPass").value, name=$("gateUser").value;
  if(!/@gmail\.com$/i.test(email)) return alert("Use a Gmail address");
  if(pass.length<6) return alert("Password: 6+ characters");
  if(!validUsername(cleanUsername(name))) return alert("Username: 3-20 chars, lowercase/numbers/_/.");
  const taken=await getDoc(doc(db,"usernames",cleanUsername(name)));
  if(taken.exists() && taken.data().uid!==me) return alert("@"+cleanUsername(name)+" is already taken");
  try{
    let cred;
    if(auth.currentUser && auth.currentUser.isAnonymous){
      try{ cred=await linkWithCredential(auth.currentUser,EmailAuthProvider.credential(email,pass)); }
      catch(e){ cred=await createUserWithEmailAndPassword(auth,email,pass); }
    } else cred=await createUserWithEmailAndPassword(auth,email,pass);
    await claimUsername(cred.user.uid,name);
    alert("Account created ✅ Your ID: @"+cleanUsername(name)); location.reload();
  }catch(e){ alert(e.message||e.code); }
};
if($("gateLogin")) $("gateLogin").onclick=async()=>{
  let id=$("gateEmail").value.trim();
  try{
    if(!id.includes("@")||id.startsWith("@")){
      const snap=await getDoc(doc(db,"usernames",cleanUsername(id)));
      if(!snap.exists()) return alert("Username not found");
      const u=await getDoc(doc(db,"users",snap.data().uid));
      id=u.data()&&u.data().email;
      if(!id) return alert("Log in with Gmail for this account");
    }
    await signInWithEmailAndPassword(auth,id,$("gatePass").value); location.reload();
  }catch(e){ alert("Login failed: "+(e.code||e.message)); }
};

setInterval(()=>{ if(myProfile.banned){ document.body.innerHTML="<div style='padding:60px 24px;text-align:center'><h2>🚫 Account banned</h2><p>Contact admin.</p></div>"; } },1500);

if($("gateForgot")) $("gateForgot").onclick=async()=>{
  const email=$("gateEmail").value.trim();
  if(!email) return alert("Write your Gmail first");
  try{ await sendPasswordResetEmail(auth,email); alert("Password reset email sent 📧"); }
  catch(e){ alert(e.code||e.message); }
};

if($("showSignup")) $("showSignup").onclick=()=>{ $("loginView").style.display="none"; $("signupView").style.display="block"; };
if($("showLogin")) $("showLogin").onclick=()=>{ $("signupView").style.display="none"; $("loginView").style.display="block"; };

async function checkAdmin(){
  const email=auth.currentUser&&auth.currentUser.email;
  let ok = me===ADMIN_UID || email==="shajibmd729@gmail.com";
  if(!ok && email){ try{ ok=(await getDoc(doc(db,"admins",email))).exists(); }catch(e){} }
  window.isAdminUser=ok;
  if(ok) loadAdmin();
}

if($("sendLogin")) $("sendLogin").onclick=()=>{ sessionStorage.setItem("wantLogin","1"); location.href=location.pathname; };
if($("sendSignup")) $("sendSignup").onclick=()=>{ sessionStorage.setItem("wantSignup","1"); location.href=location.pathname; };
if(sessionStorage.getItem("wantLogin")){ sessionStorage.removeItem("wantLogin"); const g=$("loginGate"); if(g) g.style.display="flex"; }
if(sessionStorage.getItem("wantSignup")){ sessionStorage.removeItem("wantSignup");
  setTimeout(()=>{ if($("showSignup")) $("showSignup").click(); },900); }

// ---------- Voice, reply, mention ----------
window._replyTo=null; window._grpReplyTo=null;
function renderText(t){
  if(t.startsWith("voice:")) return '<audio controls src="'+t.slice(6)+'"></audio>';
  if(t.startsWith("pic:data:image")) return '<img src="'+t.slice(4)+'" style="max-width:220px;border-radius:14px">';
  return '<p>'+esc(t).replace(/@([a-z0-9_.]+)/gi,'<b class="mention">@$1</b>')+'</p>';
}
let _rec=null,_chunks=[];
if($("voiceBtn")) $("voiceBtn").onclick=async()=>{
  if(_rec){ _rec.stop(); return; }
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:true});
    _rec=new MediaRecorder(stream); _chunks=[];
    _rec.ondataavailable=e=>_chunks.push(e.data);
    _rec.onstop=()=>{
      stream.getTracks().forEach(t=>t.stop());
      const blob=new Blob(_chunks,{type:_rec.mimeType||"audio/webm"});
      const rd=new FileReader();
      rd.onload=async()=>{ await sendChat("voice:"+rd.result); };
      rd.readAsDataURL(blob); _rec=null; $("voiceBtn").textContent="🎤";
    };
    _rec.start(); $("voiceBtn").textContent="⏹️";
    setTimeout(()=>{ if(_rec) _rec.stop(); },30000);
  }catch(e){ alert("Microphone permission needed for voice messages 🎤"); }
};

// ---------- Personal DM ----------
let dmWithUid=null, dmWithName="", unsubDm=null, unsubDmList=null;
const dmId=(a,b)=>[a,b].sort().join("_");
async function openDm(uid,name){
  dmWithUid=uid; dmWithName=name;
  $("dmChatBox").style.display="block"; $("dmWith").textContent="✉️ "+name;
  const _ex=await getDoc(doc(db,"dms",dmId(me,uid))); if(!_ex.exists()) await setDoc(doc(db,"dms",dmId(me,uid)),{members:[me,uid],names:{[me]:myProfile.nick||"Friend",[uid]:name},requestedBy:me,accepted:false,updatedAt:serverTimestamp()});
  if(unsubDm) unsubDm();
  unsubDm=onSnapshot(query(collection(db,"dms",dmId(me,uid),"msgs"),orderBy("createdAt","desc"),limit(60)),snap=>{
    const box=$("dmMsgs"); box.innerHTML="";
    snap.docs.reverse().forEach(x=>{
      const m=x.data(); const div=document.createElement("div");
      div.className="msg"+(m.uid===me?" mine":"");
      div.innerHTML="<b>"+esc(m.nick)+"</b>"+(m.replyToText?'<div class="quote">↩️ '+esc(m.replyToText)+"</div>":"")+renderText(m.text);
      const rp=document.createElement("button"); rp.className="small"; rp.textContent="↩️ Reply";
      rp.onclick=()=>{ window._dmReply={nick:m.nick,text:m.text.slice(0,80)}; $("dmText").placeholder="Reply to "+m.nick+"..."; $("dmText").focus(); };
      div.appendChild(rp); box.appendChild(div);
    });
    box.scrollTop=box.scrollHeight;
  });
}
async function sendDm(text){
  if(!dmWithUid||!text.trim()) return;
  const isVoice=text.startsWith("voice:")||text.startsWith("pic:");
  await addDoc(collection(db,"dms",dmId(me,dmWithUid),"msgs"),{uid:me,nick:myProfile.nick||"Friend",username:myProfile.username||null,text:isVoice?text:text.trim().slice(0,500),replyToText:window._dmReply?(window._dmReply.nick+": "+window._dmReply.text):null,createdAt:serverTimestamp()});
  await setDoc(doc(db,"dms",dmId(me,dmWithUid)),{last:(text.startsWith("pic:")?"🖼️ Photo":(text.startsWith("voice:")?"🎤 Voice":text.trim().slice(0,60))),updatedAt:serverTimestamp()},{merge:true});
  window._dmReply=null; $("dmText").placeholder="Message...";
}
if($("dmSend")) $("dmSend").onclick=async()=>{ await sendDm($("dmText").value); $("dmText").value=""; };
if($("dmText")) $("dmText").addEventListener("keydown",e=>{ if(e.key==="Enter"){ sendDm($("dmText").value); $("dmText").value=""; }});
let _dmRec=null,_dmChunks=[];
if($("dmVoiceBtn")) $("dmVoiceBtn").onclick=async()=>{
  if(_dmRec){ _dmRec.stop(); return; }
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:true});
    _dmRec=new MediaRecorder(stream); _dmChunks=[];
    _dmRec.ondataavailable=e=>_dmChunks.push(e.data);
    _dmRec.onstop=()=>{ stream.getTracks().forEach(t=>t.stop());
      const blob=new Blob(_dmChunks,{type:_dmRec.mimeType||"audio/webm"});
      const rd=new FileReader(); rd.onload=async()=>{ await sendDm("voice:"+rd.result); };
      rd.readAsDataURL(blob); _dmRec=null; $("dmVoiceBtn").textContent="🎤"; };
    _dmRec.start(); $("dmVoiceBtn").textContent="⏹️";
    setTimeout(()=>{ if(_dmRec) _dmRec.stop(); },30000);
  }catch(e){ alert("Microphone permission needed for voice messages 🎤"); }
};
if($("dmSearchBtn")) $("dmSearchBtn").onclick=async()=>{
  const q=$("dmSearch").value.trim().replace(/^@/,"").toLowerCase();
  const box=$("dmResult"); box.innerHTML="";
  if(!q) return;
  const snap=await getDoc(doc(db,"usernames",q));
  if(!snap.exists()){ box.innerHTML='<div class="empty">No user found with @'+esc(q)+'</div>'; return; }
  const uid=snap.data().uid;
  if(uid===me){ box.innerHTML='<div class="empty">That is you 😄</div>'; return; }
  const u=await getDoc(doc(db,"users",uid));
  const name=(u.exists()&&u.data().nick)||q;
  const div=document.createElement("div"); div.className="msg";
  div.innerHTML="<b>"+esc(name)+"</b> <small>@"+esc(q)+"</small> ";
  const fb=document.createElement("button"); fb.className="small"; fb.textContent="➕ Add Friend";
  fb.onclick=async()=>{
    const ex=await getDoc(doc(db,"dms",dmId(me,uid)));
    if(ex.exists()){ alert("Already friends or request sent 👥"); return; }
    await setDoc(doc(db,"dms",dmId(me,uid)),{members:[me,uid],names:{[me]:myProfile.nick||"Friend",[uid]:name},requestedBy:me,accepted:false,friendRequest:true,updatedAt:serverTimestamp()});
    alert("Friend request sent 👥");
  };
  const b=document.createElement("button"); b.className="small"; b.textContent="✉️ Message";
  b.onclick=()=>openDm(uid,name+" (@"+q+")");
  div.appendChild(fb); div.appendChild(b); box.appendChild(div);
};
function loadDmList(){
  if(unsubDmList) unsubDmList();
  unsubDmList=onSnapshot(query(collection(db,"dms"),where("members","array-contains",me)),snap=>{
    const box=$("dmList"); if(!box) return; box.innerHTML="";
    if(snap.empty){ box.innerHTML='<div class="empty">No chats yet. Search a @username to start.</div>'; return; }
    const reqBox=$("dmRequests"); if(reqBox) reqBox.innerHTML="";
    const frBox=$("friendRequests"); if(frBox) frBox.innerHTML="";
    let anyReq=false, anyFr=false;
    snap.docs.forEach(x=>{
      const d=x.data(); const other=(d.members||[]).find(u=>u!==me);
      const name=(d.names&&d.names[other])||"Friend";
      const isRequest=d.accepted===false && d.requestedBy && d.requestedBy!==me;
      const div=document.createElement("div"); div.className="msg";
      div.innerHTML="<b>✉️ "+esc(name)+"</b>"+(d.last?"<p>"+esc(d.last)+"</p>":"");
      if(isRequest){
        if(d.friendRequest) anyFr=true; else anyReq=true;
        const ac=document.createElement("button"); ac.className="small"; ac.textContent="✅ Accept";
        ac.onclick=async(e)=>{ e.stopPropagation(); await setDoc(doc(db,"dms",x.id),{accepted:true},{merge:true}); openDm(other,name); };
        const dc=document.createElement("button"); dc.className="small"; dc.textContent="❌ Decline";
        dc.onclick=async(e)=>{ e.stopPropagation(); await deleteDoc(doc(db,"dms",x.id)); };
        div.appendChild(ac); div.appendChild(dc);
        if(d.friendRequest){ if(frBox) frBox.appendChild(div); }
        else if(reqBox) reqBox.appendChild(div);
      } else {
        div.onclick=()=>openDm(other,name);
        box.appendChild(div);
      }
    });
    if(reqBox&&!anyReq) reqBox.innerHTML='<div class="empty">No requests.</div>';
    if(frBox&&!anyFr) frBox.innerHTML='<div class="empty">No friend requests.</div>';
    if(!box.children.length) box.innerHTML='<div class="empty">No chats yet. Search a @username to start.</div>';
  });
}
setInterval(()=>{ if(me&&!unsubDmList) loadDmList(); },3000);

if($("dmPicBtn")) $("dmPicBtn").onclick=()=>$("dmPicFile").click();
if($("dmPicFile")) $("dmPicFile").onchange=e=>{
  const f=e.target.files[0]; if(!f) return;
  const img=new Image(); const url=URL.createObjectURL(f);
  img.onload=()=>{
    const scale=Math.min(1,800/Math.max(img.width,img.height));
    const cv=document.createElement("canvas");
    cv.width=Math.round(img.width*scale); cv.height=Math.round(img.height*scale);
    cv.getContext("2d").drawImage(img,0,0,cv.width,cv.height);
    URL.revokeObjectURL(url);
    sendDm("pic:"+cv.toDataURL("image/jpeg",0.7));
  };
  img.src=url; e.target.value="";
};
