// Seul fichier qui sait où sont gardées les données.
// Pour changer de solution plus tard (PostgreSQL, Supabase...), il suffit
// de réécrire ces trois fonctions : le reste de l'application ne change pas.
export class Stockage {
  constructor(storage) {
    this.storage = storage;
  }

  async charger() {
    const lignes = await this.storage.list({ prefix: "liste:" });
    const listes = [...lignes.values()].sort((a, b) => a.creeLe - b.creeLe);
    return new Map(listes.map((l) => [l.id, l]));
  }

  async enregistrer(liste) {
    await this.storage.put(`liste:${liste.id}`, liste);
  }

  async supprimer(listeId) {
    await this.storage.delete(`liste:${listeId}`);
  }
}
