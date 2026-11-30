# Veille presse dans Grist

Widgets personnalisés Grist (DSFR) pour la veille presse : collecte RSS par tags, capture des articles « abonnés » en PDF, import sous licence (Europresse, CFC), consultation partagée avec lecteur PDF.

| Fichier | Rôle | URL du widget |
|---|---|---|
| `gestion.html` | Collecte RSS, capture des PDF, ajout par lien, import en lot, réglages, création des colonnes manquantes | `https://williamlestoilleagri-creator.github.io/Grist/grist-veille/gestion.html` |
| `consultation.html` | Lecture des articles : recherche, filtres, tags, lecteur PDF | `https://williamlestoilleagri-creator.github.io/Grist/grist-veille/consultation.html` |
| `index.html` | Application locale (les deux réunis, hors Grist, via clé API) | `https://williamlestoilleagri-creator.github.io/Grist/grist-veille/index.html` |
| `Guide-veille-presse-Grist.docx` / `.pdf` | Guide de mise en place pas à pas | — |

Dans Grist : Nouveau → Ajouter une page → Personnalisé → Data_articles → URL ci-dessus → **Accès complet au document**.

Tables utilisées : `Data_articles`, `Data_medias`, `Data_journaliste`, `Data_tags` (colonnes complémentaires créées par le bouton « Vérifier la structure » du widget Gestion).

> La diffusion interne de PDF d’articles suppose une autorisation (licence CFC, agrégateur, abonnement institutionnel). Voir le guide, §2.
