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

  // La fidélité ne compte que les commandes payées
  async function majFidelite() {
    const { data } = await db.auth.getSession();
    if (!data.session) { commandes = 0; return fidelite(); }
    const { count, error } = await db.from("commandes").select("*", { count: "exact", head: true }).in("statut", ["payee", "livree"]).eq("client", data.session.user.id);
    if (error) return;
    commandes = count || 0; fidelite();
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
    alert(`Commande n°${num} enregistrée. Paiement pas encore activé.`);
  };
}
