// Objet Liste : créer, modifier et supprimer les listes et leurs produits.
const MAX_LISTES = 50;
const MAX_PRODUITS = 300;

export class Liste {
  constructor(listes) {
    this.listes = listes;
  }

  creer(nom) {
    if (this.listes.size >= MAX_LISTES) {
      throw new Error(`Maximum ${MAX_LISTES} listes`);
    }
    const liste = {
      id: crypto.randomUUID(),
      nom: obligatoire(nom, "Le nom de la liste"),
      creeLe: Date.now(),
      produits: [],
    };
    this.listes.set(liste.id, liste);
    return liste.id;
  }

  modifier(listeId, nom) {
    trouverListe(this.listes, listeId).nom = obligatoire(nom, "Le nom de la liste");
    return listeId;
  }

  supprimer(listeId) {
    trouverListe(this.listes, listeId);
    this.listes.delete(listeId);
    return listeId;
  }

  ajouterProduit(listeId, nom, commentaire) {
    const liste = trouverListe(this.listes, listeId);
    if (liste.produits.length >= MAX_PRODUITS) {
      throw new Error(`Maximum ${MAX_PRODUITS} produits par liste`);
    }
    liste.produits.push({
      id: crypto.randomUUID(),
      nom: obligatoire(nom, "Le nom du produit"),
      commentaire: nettoyer(commentaire, 200),
      achete: false,
    });
    return listeId;
  }

  modifierProduit(listeId, produitId, nom, commentaire) {
    const produit = trouverProduit(this.listes, listeId, produitId);
    produit.nom = obligatoire(nom, "Le nom du produit");
    produit.commentaire = nettoyer(commentaire, 200);
    return listeId;
  }

  supprimerProduit(listeId, produitId) {
    trouverProduit(this.listes, listeId, produitId);
    const liste = this.listes.get(listeId);
    liste.produits = liste.produits.filter((p) => p.id !== produitId);
    return listeId;
  }
}

export function trouverListe(listes, listeId) {
  const liste = listes.get(listeId);
  if (!liste) throw new Error("Cette liste n'existe plus");
  return liste;
}

export function trouverProduit(listes, listeId, produitId) {
  const produit = trouverListe(listes, listeId).produits.find((p) => p.id === produitId);
  if (!produit) throw new Error("Ce produit n'existe plus");
  return produit;
}

function nettoyer(valeur, max) {
  return String(valeur ?? "").trim().slice(0, max);
}

function obligatoire(valeur, champ) {
  const texte = nettoyer(valeur, 80);
  if (!texte) throw new Error(`${champ} est obligatoire`);
  return texte;
}
