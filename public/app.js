const $ = (id) => document.getElementById(id);
let listes = null; // null tant que le serveur n'a pas répondu
let socket = null;
let connecte = false;
let essais = 0;
let relance = null;
let attentePong = null;

/* ---------- Connexion temps réel ---------- */

function connecter() {
  clearTimeout(relance);
  const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
  socket = ws;
  ws.onmessage = ({ data }) => {
    if (ws !== socket) return;
    if (data === "pong") {
      clearTimeout(attentePong);
      attentePong = null;
      return;
    }
    const message = JSON.parse(data);
    if (message.type === "etat") {
      listes = message.listes;
      connecte = true;
      essais = 0;
      afficher();
    } else if (message.type === "listeCreee") {
      location.hash = `listes/${message.id}`;
    } else if (message.type === "erreur") {
      informer(message.texte);
    }
  };
  ws.onclose = () => {
    if (ws === socket) perdue();
  };
}

function perdue() {
  socket = null;
  connecte = false;
  clearTimeout(attentePong);
  attentePong = null;
  afficher();
  clearTimeout(relance);
  relance = setTimeout(connecter, Math.min(1000 * 2 ** essais++, 15000));
}

// Vérifie que la connexion est vivante (le réseau coupe souvent en magasin).
function verifier() {
  if (!connecte || attentePong) return;
  socket.send("ping");
  attentePong = setTimeout(() => {
    const ancien = socket;
    perdue();
    ancien?.close();
  }, 6000);
}
setInterval(verifier, 20000);

function reprendre() {
  if (document.visibilityState !== "visible") return;
  if (connecte) verifier();
  else if (!socket) {
    essais = 0;
    connecter();
  }
}
document.addEventListener("visibilitychange", reprendre);
addEventListener("online", reprendre);

function envoyer(action, donnees = {}) {
  if (!connecte || socket.readyState !== WebSocket.OPEN) {
    informer("Hors ligne : l'action n'a pas été enregistrée");
    return false;
  }
  socket.send(JSON.stringify({ action, ...donnees }));
  return true;
}

/* ---------- Affichage ---------- */

function route() {
  const [fonction, id] = location.hash.slice(1).split("/");
  return { fonction: fonction === "suivi" ? "suivi" : "listes", id };
}

function afficher() {
  const { fonction, id } = route();
  const focus = document.activeElement?.dataset?.cle;
  const liste = listes?.find((l) => l.id === id);

  $("connexion").textContent = connecte ? "En direct" : listes ? "Hors ligne" : "Connexion…";
  for (const f of ["listes", "suivi"]) {
    if (f === fonction) $(`onglet-${f}`).setAttribute("aria-current", "page");
    else $(`onglet-${f}`).removeAttribute("aria-current");
  }
  $("retour").hidden = !id;
  $("retour").href = `#${fonction}`;
  $("form-liste").hidden = fonction !== "listes" || !!id;
  $("form-produit").hidden = fonction !== "listes" || !liste;
  $("contenu").replaceChildren();
  $("actions").replaceChildren();
  $("resume").textContent = "";

  if (!listes) $("titre").textContent = "Chargement…";
  else if (id && !liste) {
    $("titre").textContent = "Liste introuvable";
    $("resume").textContent = "Elle a peut-être été supprimée.";
  } else if (!id) afficherListes(fonction);
  else if (fonction === "listes") afficherEdition(liste);
  else afficherSuivi(liste);

  for (const el of document.querySelectorAll("main button, main input")) el.disabled = !connecte;
  if (focus) document.querySelector(`[data-cle="${focus}"]`)?.focus({ preventScroll: true });
}

function afficherListes(fonction) {
  $("titre").textContent = fonction === "listes" ? "Mes listes" : "Suivi des achats";
  $("resume").textContent = listes.length
    ? fonction === "listes" ? "Choisissez une liste pour la remplir." : "Choisissez la liste à suivre."
    : fonction === "listes" ? "Aucune liste. Créez la première." : "Aucune liste. Créez-en une dans l'onglet Listes.";
  for (const l of listes) {
    const lien = texte("a", l.nom, avancement(l));
    lien.href = `#${fonction}/${l.id}`;
    ligne(lien);
  }
}

function afficherEdition(liste) {
  $("titre").textContent = liste.nom;
  $("resume").textContent = liste.produits.length ? pluriel(liste.produits.length) : "Liste vide. Ajoutez un produit.";
  for (const p of liste.produits) {
    ligne(
      texte("div", p.nom, p.commentaire),
      bouton("Modifier", `m-${p.id}`, () => ouvrirDialogue("Modifier le produit", p, (nom, commentaire) =>
        envoyer("liste.modifierProduit", { listeId: liste.id, produitId: p.id, nom, commentaire })), p.nom),
      bouton("Supprimer", `s-${p.id}`, () =>
        envoyer("liste.supprimerProduit", { listeId: liste.id, produitId: p.id }), p.nom),
    );
  }
  $("actions").append(
    bouton("Renommer la liste", "renommer", () => ouvrirDialogue("Renommer la liste", { nom: liste.nom }, (nom) =>
      envoyer("liste.modifier", { listeId: liste.id, nom }))),
    bouton("Supprimer la liste", "supprimer", () => {
      if (confirm(`Supprimer « ${liste.nom} » pour tout le monde ?`) &&
          envoyer("liste.supprimer", { listeId: liste.id })) location.hash = "listes";
    }),
  );
}

function afficherSuivi(liste) {
  $("titre").textContent = liste.nom;
  $("resume").textContent = avancement(liste);
  // Les produits achetés passent en bas.
  const tries = [...liste.produits].sort((a, b) => a.achete - b.achete);
  for (const p of tries) {
    const label = document.createElement("label");
    const case_ = document.createElement("input");
    case_.type = "checkbox";
    case_.checked = p.achete;
    case_.dataset.cle = `c-${p.id}`;
    case_.onchange = () => {
      if (!envoyer("suivi.cocher", { listeId: liste.id, produitId: p.id, achete: case_.checked })) {
        case_.checked = p.achete;
      }
    };
    label.append(case_, texte("span", p.nom, p.commentaire));
    ligne(label).classList.toggle("achete", p.achete);
  }
  if (liste.produits.some((p) => p.achete)) {
    $("actions").append(bouton("Tout décocher", "reinit", () => {
      if (confirm("Décocher tous les produits pour tout le monde ?")) envoyer("suivi.reinitialiser", { listeId: liste.id });
    }));
  }
}

const pluriel = (n) => `${n} produit${n > 1 ? "s" : ""}`;

function avancement(liste) {
  const total = liste.produits.length;
  if (!total) return "Liste vide";
  const n = liste.produits.filter((p) => p.achete).length;
  return `${n} sur ${total} acheté${n > 1 ? "s" : ""}`;
}

function ligne(...enfants) {
  const li = document.createElement("li");
  li.append(...enfants);
  $("contenu").append(li);
  return li;
}

function texte(balise, nom, detail) {
  const el = document.createElement(balise);
  el.className = "texte";
  for (const [classe, valeur] of [["nom", nom], ["commentaire", detail]]) {
    if (!valeur) continue;
    const span = document.createElement("span");
    span.className = classe;
    span.textContent = valeur;
    el.append(span);
  }
  return el;
}

function bouton(libelle, cle, action, cible) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "discret";
  b.textContent = libelle;
  b.dataset.cle = cle;
  if (cible) b.setAttribute("aria-label", `${libelle} ${cible}`);
  b.onclick = action;
  return b;
}

let minuteur;
function informer(contenu) {
  $("message").textContent = contenu;
  $("message").hidden = false;
  clearTimeout(minuteur);
  minuteur = setTimeout(() => ($("message").hidden = true), 4000);
}

/* ---------- Formulaires ---------- */

$("form-liste").onsubmit = (e) => {
  e.preventDefault();
  const f = e.target;
  if (envoyer("liste.creer", { nom: f.elements.nom.value })) f.reset();
};

$("form-produit").onsubmit = (e) => {
  e.preventDefault();
  const { nom, commentaire } = e.target.elements;
  if (envoyer("liste.ajouterProduit", { listeId: route().id, nom: nom.value, commentaire: commentaire.value })) {
    e.target.reset();
    nom.focus();
  }
};

let valider = null;
function ouvrirDialogue(titre, valeurs, action) {
  const { nom, commentaire } = $("form-dialogue").elements;
  $("dialogue-titre").textContent = titre;
  nom.value = valeurs.nom;
  commentaire.value = valeurs.commentaire ?? "";
  $("champ-commentaire").hidden = valeurs.commentaire === undefined;
  valider = action;
  $("dialogue").showModal();
}
$("annuler").onclick = () => $("dialogue").close();
$("form-dialogue").onsubmit = (e) => {
  const { nom, commentaire } = e.target.elements;
  // Hors ligne, on garde la fenêtre ouverte pour ne pas perdre la saisie.
  if (valider(nom.value, commentaire.value) === false) e.preventDefault();
};

addEventListener("hashchange", afficher);
afficher();
connecter();
