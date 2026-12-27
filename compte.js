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
    if (error) return alert("Impossible : " + error.message);
    if (!data.session) return alert("Compte non activé : contactez la boutique.");
    boite.close(); majFidelite();
  }
  $("#c-creer").onclick = () => connecter(true);
  $("#c-entrer").onclick = () => connecter(false);
  $("#c-sortir").onclick = async () => { await db.auth.signOut(); boite.close(); majFidelite(); };

  // Paiement Wave vérifié à la main : remplis l'un des deux
  const NUMERO_WAVE = "77 623 89 14";
  const LIEN_WAVE = "";
  const paie = document.createElement("dialog");
  paie.style.cssText = boite.style.cssText;
  paie.innerHTML = `<h3>Payer ma commande</h3><p id="w-texte"></p>
    <p><a id="w-lien" target="_blank" rel="noopener" style="color:var(--rose)">Ouvrir Wave</a></p>
    <p><input id="w-ref" placeholder="Identifiant de la transaction"></p>
    <button id="w-ok" class="fort">J’ai payé</button> <button id="w-plus">Plus tard</button>`;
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
  $("#w-plus").onclick = () => paie.close();
  $("#w-ok").onclick = async () => {
    const { error } = await db.rpc("declarer_paiement", { num: aPayer.id, ref: $("#w-ref").value });
    if (error) return alert(error.message);
    paie.close(); $("#w-ref").value = "";
    alert("Merci ! Nous vérifions votre paiement avant de préparer la commande."); majFidelite();
  };
  async function chercherPaiement(client) {
    const { data } = await db.from("commandes").select("id,total").eq("client", client)
      .eq("statut", "en_attente").is("ref_paiement", null).order("id", { ascending: false }).limit(1);
    aPayer = data && data[0];
    payerBtn.hidden = !aPayer || !(NUMERO_WAVE || LIEN_WAVE);
    if (payerBtn.hidden) return;
    $("#w-texte").textContent = `Commande n°${aPayer.id} : envoyez ${aPayer.total} FCFA par Wave ${NUMERO_WAVE ? "au " + NUMERO_WAVE : "avec le lien ci-dessous"}, puis saisissez l’identifiant de la transaction.`;
    $("#w-lien").hidden = !LIEN_WAVE; $("#w-lien").href = LIEN_WAVE;
  }

  // La fidélité ne compte que les commandes payées
  async function majFidelite() {
    const { data } = await db.auth.getSession();
    cadeauBtn.hidden = payerBtn.hidden = true;
    if (!data.session) { commandes = 0; return fidelite(); }
    const id = data.session.user.id;
    await chercherPaiement(id);
    const c = await db.from("commandes").select("*", { count: "exact", head: true }).in("statut", ["payee", "livree"]).eq("client", id);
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
    const { data: num, error } = await db.rpc("commander", {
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
}
