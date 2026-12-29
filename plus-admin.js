let zonePlus;
function panneau(titre) {
  const d = document.createElement("details"), s = document.createElement("summary"), c = document.createElement("div");
  d.style.cssText = "background:var(--carte);border-radius:14px;padding:14px;margin:10px 0";
  s.textContent = titre; d.append(s, c); zonePlus.append(d); return c;
}
let pResume, pReglages, pAvis;
function preparer() {
  if (zonePlus) return;
  zonePlus = document.createElement("div"); $("vue-cmd").before(zonePlus);
  pResume = panneau("📊 Aujourd’hui"); pReglages = panneau("⚙️ Réglages"); pAvis = panneau("⭐ Avis à valider");
  pReglages.innerHTML = `<p><label><input id="r-ouvert" type="checkbox"> Commandes ouvertes</label></p>
    <p><label>Heure limite du jour même <input id="r-heure" type="number" min="0" max="24"></label></p>
    <p><label>Annonce ou plat du jour<br><input id="r-annonce" maxlength="150" style="width:100%"></label></p>
    <p><label>Quartiers, un par ligne : Nom = prix<br><textarea id="r-zones" rows="5" style="width:100%" placeholder="Mermoz = 1000"></textarea></label></p>
    <button id="r-ok" class="fort">Enregistrer</button>`;
  $("r-ok").onclick = async () => {
    const lignes = $("r-zones").value.split("\n").filter(l => l.trim());
    const zones = lignes.map(l => { const [nom, prix] = l.split("="); return { nom: nom.trim(), prix: Number((prix || "").trim() || NaN) }; });
    if (zones.some(z => !z.nom || !Number.isInteger(z.prix) || z.prix < 0)) return alert("Format des quartiers : Nom = prix");
    const { error } = await db.from("reglages").update({ ouvert: $("r-ouvert").checked, heure_limite: Number($("r-heure").value),
      annonce: $("r-annonce").value.trim(), zones }).eq("id", 1);
    alert(error ? error.message : "Réglages enregistrés");
  };
}
async function chargerPlus() {
  preparer();
  const { data: r } = await db.from("reglages").select("*").single();
  if (r) {
    $("r-ouvert").checked = r.ouvert; $("r-heure").value = r.heure_limite; $("r-annonce").value = r.annonce;
    $("r-zones").value = r.zones.map(z => `${z.nom} = ${z.prix}`).join("\n");
  }
  const { data } = await db.from("avis").select("*").eq("publie", false);
  pAvis.replaceChildren();
  if (!data || !data.length) ajouter(pAvis, "p", "Aucun avis en attente.");
  for (const v of data || []) {
    const a = ajouter(pAvis, "p", `${v.nom} · ${v.note}/5 : ${v.texte} `);
    ajouter(a, "button", "Publier").onclick = async () => { await db.from("avis").update({ publie: true }).eq("id", v.id); chargerPlus(); };
    ajouter(a, "button", "Rejeter").onclick = async () => { await db.from("avis").delete().eq("id", v.id); chargerPlus(); };
  }
}
function resume() {
  preparer();
  const jour = new Date().toISOString().slice(0, 10);
  const payees = commandes.filter(x => x.date_livraison === jour && ["payee", "prete", "livree"].includes(x.statut));
  const quantites = {};
  for (const x of payees.filter(x => x.statut === "payee")) for (const l of x.articles) quantites[l.id] = (quantites[l.id] || 0) + l.q;
  pResume.replaceChildren();
  ajouter(pResume, "h3", `${payees.reduce((s, x) => s + x.total, 0)} FCFA encaissés pour aujourd’hui`);
  ajouter(pResume, "p", "À préparer :");
  for (const [id, q] of Object.entries(quantites)) ajouter(pResume, "p", `${q} × ${(plats.find(p => p.id === Number(id)) || {}).nom} (case ${id})`);
}

// Liste des clients inscrits
const chargerAvant = chargerPlus;
let pClients;
chargerPlus = async function () {
  await chargerAvant();
  if (!pClients) pClients = panneau("Clients inscrits");
  const { data } = await db.from("profils").select("*");
  if (!data) return;
  pClients.replaceChildren();
  ajouter(pClients, "h3", `${data.length} compte(s), le v\u00f4tre compris`);
  for (const c of data) ajouter(pClients, "p", `${c.nom || "?"} \u00b7 ${c.tel}`);
};
