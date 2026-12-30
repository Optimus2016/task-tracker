import { trouverListe, trouverProduit } from "./liste.js";

// Objet Suivi : cocher ce qui est acheté pendant les courses.
export class Suivi {
  constructor(listes) {
    this.listes = listes;
  }

  cocher(listeId, produitId, achete) {
    trouverProduit(this.listes, listeId, produitId).achete = achete === true;
    return listeId;
  }

  // Décoche tout, pour réutiliser la même liste la semaine suivante.
  reinitialiser(listeId) {
    for (const produit of trouverListe(this.listes, listeId).produits) {
      produit.achete = false;
    }
    return listeId;
  }
}
