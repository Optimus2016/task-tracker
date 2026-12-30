import { DurableObject } from "cloudflare:workers";
import { Liste } from "./liste.js";
import { Suivi } from "./suivi.js";
import { Stockage } from "./stockage.js";

// Point d'entrée : dirige les téléphones vers l'espace partagé.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/ws") {
      return new Response("Page introuvable", { status: 404 });
    }
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Connexion WebSocket attendue", { status: 426 });
    }
    // Refuse les connexions lancées depuis un autre site.
    const origine = request.headers.get("Origin");
    if (origine && new URL(origine).host !== url.host) {
      return new Response("Origine refusée", { status: 403 });
    }
    return env.ESPACE.getByName("principal").fetch(request);
  },
};

// Espace partagé : reçoit les actions et prévient tous les écrans connectés.
export class Espace extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.stockage = new Stockage(ctx.storage);
    this.ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair("ping", "pong"),
    );
    ctx.blockConcurrencyWhile(async () => {
      this.listes = await this.stockage.charger();
      this.liste = new Liste(this.listes);
      this.suivi = new Suivi(this.listes);
    });
  }

  async fetch() {
    const [client, serveur] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(serveur);
    serveur.send(this.etat());
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, texte) {
    try {
      const message = JSON.parse(texte);
      const id = this.executer(message);
      const liste = this.listes.get(id);
      if (liste) await this.stockage.enregistrer(liste);
      else await this.stockage.supprimer(id);

      for (const ecran of this.ctx.getWebSockets()) {
        try {
          ecran.send(this.etat());
        } catch {
          // Écran déjà déconnecté : il recevra l'état à sa reconnexion.
        }
      }
      if (message.action === "liste.creer") {
        ws.send(JSON.stringify({ type: "listeCreee", id }));
      }
    } catch (erreur) {
      ws.send(JSON.stringify({ type: "erreur", texte: erreur.message }));
    }
  }

  webSocketClose(ws, code) {
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code);
    } catch {
      // Déjà fermé.
    }
  }

  // Chaque action renvoie l'identifiant de la liste concernée.
  executer(m) {
    switch (m.action) {
      case "liste.creer":
        return this.liste.creer(m.nom);
      case "liste.modifier":
        return this.liste.modifier(m.listeId, m.nom);
      case "liste.supprimer":
        return this.liste.supprimer(m.listeId);
      case "liste.ajouterProduit":
        return this.liste.ajouterProduit(m.listeId, m.nom, m.commentaire);
      case "liste.modifierProduit":
        return this.liste.modifierProduit(m.listeId, m.produitId, m.nom, m.commentaire);
      case "liste.supprimerProduit":
        return this.liste.supprimerProduit(m.listeId, m.produitId);
      case "suivi.cocher":
        return this.suivi.cocher(m.listeId, m.produitId, m.achete);
      case "suivi.reinitialiser":
        return this.suivi.reinitialiser(m.listeId);
      default:
        throw new Error("Action inconnue");
    }
  }

  etat() {
    return JSON.stringify({ type: "etat", listes: [...this.listes.values()] });
  }
}
