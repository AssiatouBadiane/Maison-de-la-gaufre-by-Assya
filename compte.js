// À REMPLIR : Supabase > Project Settings > API (clé "anon" publique uniquement)
const URL_SUPABASE = "https://cuozoeafueredhtevslh.supabase.co";
const CLE_PUBLIQUE = "sb_publishable_xVVeDP1SlTTktBN6wkGzeA_mpDZbLKD";

if (URL_SUPABASE && CLE_PUBLIQUE) {
  const db = supabase.createClient(URL_SUPABASE, CLE_PUBLIQUE);
  const boite = document.createElement("dialog");
  boite.style.cssText = "background:var(--carte);color:var(--texte);border:1px solid var(--rose);border-radius:12px;padding:24px";
  boite.innerHTML = `<h3>Mon compte</h3>
    <p><input id="c-nom" placeholder="Nom (inscription)"></p>
    <p><input id="c-tel" type="tel" placeholder="77 123 45 67"></p>
    <p><input id="c-mdp" type="password" placeholder="Mot de passe (6 min.)"></p>
    <button id="c-creer" class="fort">Créer mon compte</button> <button id="c-entrer">Me connecter</button>
    <button id="c-sortir">Me déconnecter</button> <button id="c-fermer">Fermer</button>`;
  document.body.append(boite);
  const lien = document.createElement("button");
  lien.textContent = "Mon compte";
  lien.onclick = () => boite.showModal();
  $("nav").append(lien);
  $("#c-fermer").onclick = () => boite.close();

  async function connecter(creation) {
    const tel = $("#c-tel").value.replace(/\D/g, "").slice(-9);
    if (tel.length !== 9) return alert("Numéro invalide");
    // Le numéro sert d'identifiant, sans SMS
    const infos = { email: `${tel}@clients.maisongaufre.app`, password: $("#c-mdp").value };
    if (creation) infos.options = { data: { nom: $("#c-nom").value.trim(), tel } };
    if (infos.password.length < 6) return alert("Mot de passe : 6 caractères minimum");
    if (creation && !infos.options.data.nom) return alert("Indiquez votre nom");
    const { data, error } = creation ? await db.auth.signUp(infos) : await db.auth.signInWithPassword(infos);
    if (error) return alert(/registered/.test(error.message) ? "Ce num\u00e9ro a d\u00e9j\u00e0 un compte : connectez-vous." : /Invalid login/.test(error.message) ? "Num\u00e9ro ou mot de passe incorrect." : "Impossible : " + error.message);
    if (!data.session) return alert("Compte non activé : contactez la boutique.");
    boite.close(); majFidelite();
  }
  $("#c-creer").onclick = () => connecter(true);
  $("#c-entrer").onclick = () => connecter(false);
  $("#c-sortir").onclick = async () => { await db.auth.signOut(); boite.close(); majFidelite(); };

  // Paiement Wave vérifié à la main : remplis l'un des deux
  const NUMERO_WAVE = "77 623 89 14";
  const LIEN_WAVE = "https://pay.wave.com/m/M_sn_sqBozh79uxC0/c/sn/";
  const paie = document.createElement("dialog");
  paie.style.cssText = boite.style.cssText;
  paie.innerHTML = `<h3>Payer ma commande</h3><p id="w-texte"></p>
    <p><a id="w-lien" target="_blank" rel="noopener" class="fort" style="display:block;text-align:center;padding:14px;border-radius:999px;background:var(--rose);color:#140d09;text-decoration:none">Payer avec Wave</a></p>
    <button id="w-especes" style="width:100%">Payer en espèces</button>
    <button id="w-fermer" aria-label="Fermer" style="display:block;margin:12px auto 0;width:44px;border:0">✕</button>`;
  document.body.append(paie);
  const bouton = (parent, texte, action) => {
    const b = document.createElement("button");
    b.textContent = texte; b.hidden = true; b.onclick = action; parent.append(b); return b;
  };
  let aPayer;
  const payerBtn = bouton($("nav"), "Payer ma commande", () => paie.showModal());
  const cadeauBtn = bouton($("#fidelite"), "Réclamer mon cadeau", async () => {
    const { error } = await db.rpc("reclamer_cadeau");
    if (error) return alert(error.message);
    alert("Demande envoyée ! La boutique vous remettra votre box."); majFidelite();
  });
  $("#w-fermer").onclick = () => paie.close();
  // Wave : on note le choix, le lien s'ouvre en même temps
  $("#w-lien").onclick = () => { db.rpc("declarer_paiement", { num: aPayer.id, ref: "Wave" }).then(() => {}); };
  $("#w-especes").onclick = async () => {
    const { error } = await db.rpc("declarer_paiement", { num: aPayer.id, ref: "Espèces" });
    if (error) return alert("Choix déjà enregistré. Contactez la boutique pour le changer.");
    paie.close(); alert("C’est noté : vous paierez en espèces."); majFidelite();
  };
  async function chercherPaiement(client) {
    const { data } = await db.from("commandes").select("id,total").eq("client", client)
      .eq("statut", "en_attente").or("ref_paiement.is.null,ref_paiement.eq.Wave").order("id", { ascending: false }).limit(1);
    aPayer = data && data[0];
    payerBtn.hidden = !aPayer || !(NUMERO_WAVE || LIEN_WAVE);
    if (payerBtn.hidden) return;
    $("#w-texte").textContent = `Commande n°${aPayer.id} : veuillez payer Assia ${aPayer.total} FCFA avec Wave en cliquant sur ce bouton, ou choisissez les espèces.`;
    $("#w-lien").href = `${LIEN_WAVE}?amount=${aPayer.total}`;
  }

  // La fidélité ne compte que les commandes payées
  async function majFidelite() {
    const { data } = await db.auth.getSession();
    cadeauBtn.hidden = payerBtn.hidden = true;
    if (!data.session) { commandes = 0; return fidelite(); }
    const id = data.session.user.id;
    await chercherPaiement(id);
    const c = await db.from("commandes").select("*", { count: "exact", head: true }).in("statut", ["payee", "prete", "livree"]).eq("client", id);
    const k = await db.from("cadeaux").select("statut").eq("client", id);
    if (c.error || k.error) return;
    const dispo = Math.floor(c.count / 5) - k.data.length;
    const n = dispo > 0 ? 5 : c.count % 5;
    $("#tampons").textContent = "●".repeat(n) + "○".repeat(5 - n);
    cadeauBtn.hidden = dispo <= 0;
    $("#cadeau").textContent = dispo > 0 ? "Bravo ! Votre box gratuite vous attend."
      : k.data.some(x => x.statut === "demande") ? "Cadeau demandé, la boutique vous contacte."
      : `Encore ${5 - n} commande(s) payée(s) avant votre box gratuite.`;
  }
  majFidelite();

  // La carte vient de la base de données
  const propre = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  db.from("produits").select("*").eq("actif", true).order("id").then(({ data, error }) => {
    if (error || !data.length || !data[0].type) return;
    produits.splice(0, produits.length, ...data.map(p => ({ ...p, nom: propre(p.nom), photo: propre(p.photo || "") })));
    menu();
  });

  // Commande possible le jour même
  $("#date").min = $("#date").value = new Date().toISOString().slice(0, 10);
  $("#payer").textContent = "Commander";
  // Le nom et le numéro viennent du compte
  $("#nom").hidden = $("#tel").hidden = true;
  $("#payer").onclick = async () => {
    const { data } = await db.auth.getSession();
    if (!data.session) return boite.showModal();
    if (!panier.length || !$("#adresse").value.trim() || !$("#date").value)
      return alert("Ajoutez une gaufre, une adresse et une date.");
    $("#payer").disabled = true; // évite les commandes en double
    const { data: num, error } = await db.rpc("commander_v2", {
      quartier: $("#quartier").value, heure: $("#heure").value,
      articles: panier.map(l => ({ id: l.id, q: l.q })),
      adresse: $("#adresse").value.trim(), jour: $("#date").value });
    $("#payer").disabled = false;
    if (error) return alert("Commande refusée : " + error.message);
    $("#form").hidden = false; $("#info").hidden = true;
    panier = []; afficher(); pluie(); $("#panier").classList.remove("ouvert");
    await majFidelite();
    if (aPayer && (NUMERO_WAVE || LIEN_WAVE)) paie.showModal();
    else alert(`Commande n°${num} enregistrée. La boutique vous contactera pour le paiement.`);
  };

  // Livraison, fermeture et annonce
  const creer = (type, parent, texte = "") => { const e = document.createElement(type); e.textContent = texte; parent.append(e); return e; };
  const quartier = document.createElement("select"); quartier.id = "quartier"; quartier.style.width = "100%"; quartier.hidden = true;
  const heureLabel = document.createElement("label"); heureLabel.textContent = "Heure souhaitée ";
  const heure = creer("input", heureLabel); heure.type = "time"; heure.id = "heure";
  const infoLivraison = document.createElement("p");
  $("#payer").before(quartier, heureLabel, infoLivraison);
  const annonce = document.createElement("p");
  annonce.style.cssText = "text-align:center;padding:10px;margin:0;background:var(--rose);color:#140d09";
  annonce.hidden = true; $("nav").after(annonce);
  db.from("reglages").select("*").single().then(({ data: r }) => {
    if (!r) return;
    const message = r.ouvert ? r.annonce : "Commandes fermées pour le moment. " + r.annonce;
    annonce.textContent = message; annonce.hidden = !message;
    $("#payer").disabled = !r.ouvert;
    infoLivraison.textContent = `Commandes du jour même avant ${r.heure_limite} h.`;
    quartier.hidden = !r.zones.length;
    if (r.zones.length) creer("option", quartier, "Choisissez votre quartier").value = "";
    for (const z of r.zones) creer("option", quartier, `${z.nom} : livraison ${z.prix} FCFA`).value = z.nom;
  });

  // Mes commandes
  const mes = document.createElement("dialog"); mes.style.cssText = boite.style.cssText; document.body.append(mes);
  const NOMS = { en_attente: "En attente", payee: "Payée, en préparation", prete: "Prête : venez la récupérer", livree: "Livrée", annulee: "Annulée" };
  creer("button", $("nav"), "Mes commandes").onclick = async () => {
    const { data: s } = await db.auth.getSession();
    if (!s.session) return boite.showModal();
    const { data } = await db.from("commandes").select("*").eq("client", s.session.user.id).order("id", { ascending: false }).limit(10);
    mes.replaceChildren(); creer("h3", mes, "Mes commandes");
    for (const x of data || []) creer("p", mes, `N°${x.id} · ${x.total} FCFA · ${x.date_livraison} · ${NOMS[x.statut]}`);
    if (!data || !data.length) creer("p", mes, "Aucune commande.");
    creer("button", mes, "Fermer").onclick = () => mes.close();
    mes.showModal();
  };

  // Avis partagés, publiés après validation
  $("#info").textContent = "Les clients ayant payé une commande peuvent laisser un avis.";
  $("#form").hidden = false;
  db.from("avis").select("nom,note,texte").eq("publie", true).order("cree", { ascending: false }).limit(20).then(({ data }) => {
    $("#liste").replaceChildren();
    for (const a of data || []) creer("li", $("#liste"), `${"★".repeat(a.note)} ${a.texte} (${a.nom})`);
  });
  $("#publier").onclick = async () => {
    const { data: s } = await db.auth.getSession();
    if (!s.session) return boite.showModal();
    const { error } = await db.from("avis").insert({ client: s.session.user.id, nom: (s.session.user.user_metadata.nom || "Client").slice(0, 30),
      note: $("#note").value.length, texte: $("#avis").value.trim() });
    if (error) return alert("Avis refusé : il faut une commande payée.");
    $("#avis").value = ""; alert("Merci ! Votre avis sera publié après validation.");
  };

  // Prévient le client tant que le site est ouvert
  const suivi = document.createElement("p");
  suivi.style.cssText = "position:fixed;left:12px;right:12px;bottom:70px;z-index:6;padding:14px;border-radius:10px;background:var(--rose);color:#140d09;cursor:pointer";
  suivi.hidden = true; suivi.onclick = () => suivi.hidden = true; document.body.append(suivi);
  async function suivre() {
    const { data: s } = await db.auth.getSession();
    if (!s.session) return;
    const id = s.session.user.id;
    const { data } = await db.from("commandes").select("id,statut").eq("client", id).order("id", { ascending: false }).limit(10);
    if (!data) return;
    const cle = "statuts-" + id, avant = lire(cle, {});
    for (const x of data) {
      if (!avant[x.id] || avant[x.id] === x.statut) continue;
      const texte = `Commande n°${x.id} : ${NOMS[x.statut]}`;
      suivi.textContent = texte + " (toucher pour fermer)"; suivi.hidden = false;
      try { new Notification("Ma Maison de la Gaufre", { body: texte }); } catch {}
    }
    garder(cle, Object.fromEntries(data.map(x => [x.id, x.statut])));
  }
  suivre(); setInterval(suivre, 30000);
  $("#payer").addEventListener("click", () => { try { Notification.requestPermission(); } catch {} });

  // Notifications même quand le site est fermé
  const cloche = document.createElement("button");
  cloche.textContent = "🔔 Me prévenir"; $("nav").append(cloche);
  cloche.onclick = async () => {
    const { data: s } = await db.auth.getSession();
    if (!s.session) return boite.showModal();
    if (!("serviceWorker" in navigator) || !("PushManager" in window))
      return alert("Sur iPhone : bouton Partager, « Sur l’écran d’accueil », puis ouvrez la boutique depuis cette icône et touchez à nouveau 🔔.");
    try {
      if (await Notification.requestPermission() !== "granted") return alert("Autorisez les notifications dans les réglages.");
      await navigator.serviceWorker.register("sw.js");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: "BEO5wWFduGjTnwAKBS4F9RhRz9t_4ot_1ALXVlqgIBi02EERwDgdAbOhzb2Nkltac56MybuyrDAtEWMaupY-eWI" });
      const { error } = await db.rpc("abonner", { sub: sub.toJSON() });
      if (error) throw error;
      alert("C’est activé : vous serez prévenu quand votre commande changera.");
    } catch (e) { alert("Activation impossible : " + e.message); }
  };
}

// Inscription plus simple
(() => {
  const nom = document.getElementById("c-nom");
  if (!nom) return;
  const d = nom.closest("dialog"), el = id => document.getElementById(id);
  const lien = document.createElement("button");
  lien.style.cssText = "border:0;background:none;text-decoration:underline";
  d.append(lien);
  let creation = false;
  const voir = () => {
    const connecte = Object.keys(localStorage).some(k => k.endsWith("-auth-token"));
    d.querySelector("h3").textContent = connecte ? "Mon compte" : creation ? "Cr\u00e9er mon compte" : "Me connecter";
    nom.parentElement.hidden = connecte || !creation;
    el("c-tel").parentElement.hidden = el("c-mdp").parentElement.hidden = connecte;
    el("c-creer").hidden = connecte || !creation;
    el("c-entrer").hidden = connecte || creation;
    el("c-entrer").className = "fort";
    el("c-sortir").hidden = !connecte;
    lien.hidden = connecte;
    lien.textContent = creation ? "J\u2019ai d\u00e9j\u00e0 un compte" : "Nouveau ? Cr\u00e9er un compte";
  };
  lien.onclick = () => { creation = !creation; voir(); };
  new MutationObserver(() => { if (d.open) voir(); }).observe(d, { attributes: true, attributeFilter: ["open"] });
  d.onkeydown = e => { if (e.key === "Enter" && e.target.tagName === "INPUT") el(creation ? "c-creer" : "c-entrer").click(); };
})();
// Bouton « Installer l’application »
(() => {
  if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) return;
  const b = document.createElement("button");
  b.textContent = "Installer l’application";
  document.querySelector("nav").append(b);
  let invite;
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); invite = e; });
  addEventListener("appinstalled", () => b.remove());
  b.onclick = async () => {
    if (invite) { invite.prompt(); invite = null; return; }
    alert(/iphone|ipad|ipod/i.test(navigator.userAgent)
      ? "Sur iPhone : dans Safari, touchez Partager puis « Sur l’écran d’accueil »."
      : "Ouvrez le menu de votre navigateur puis touchez « Installer l’application » ou « Ajouter à l’écran d’accueil ».");
  };
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
})();

// Menu qui range les boutons
(() => {
  const nav = document.querySelector("nav");
  const titre = nav.querySelector("strong");
  const panneau = document.createElement("div");
  panneau.hidden = true;
  panneau.style.cssText = "width:100%;display:flex;flex-direction:column;align-items:stretch;text-align:center;gap:10px;padding:8px 0";
  const ouvrir = document.createElement("button");
  ouvrir.textContent = "\u2630 Menu";
  for (const e of [...nav.children])
    if (e !== titre && !/^(Installer|Payer)/.test(e.textContent)) panneau.append(e);
  nav.append(ouvrir, panneau);
  ouvrir.onclick = () => {
    panneau.hidden = !panneau.hidden;
    ouvrir.textContent = panneau.hidden ? "\u2630 Menu" : "\u2715 Fermer";
  };
  panneau.addEventListener("click", () => { panneau.hidden = true; ouvrir.textContent = "\u2630 Menu"; });
})();
