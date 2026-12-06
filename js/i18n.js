/* Interface language: English (written in the code) or French (translated on display).
   The screens are built in English; when French is chosen, every text shown (screens, dialogs,
   messages, documents) goes through I18n.tr: exact phrases, then patterns, then the pieces of
   composed texts ("A · B", "A — B", "A → B"). Elements marked translate="no" (titles,
   descriptions typed by the crew) are left as written. */
'use strict';

const FR = {
  // profiles, functions
  'Manager': 'Manager', 'Service': 'Service', 'Technician': 'Technicien',
  'Staff Captain': 'Second Capitaine', 'Chief Engineer': 'Chef mécanicien', 'Hotel Manager': 'Hotel Manager', 'Chief Electrician': 'Chef électricien', 'Hotel Engineer': 'Hotel Engineer',
  'Reception': 'Réception', 'Housekeeping': 'Housekeeping', 'Restaurant Manager': 'Restaurant Manager', 'SPA': 'SPA', 'Bar': 'Bar', 'Galley (Cook)': 'Cuisine (Cook)',
  'Carpenter': 'Charpentier', 'Electrician': 'Électricien', 'Plumber': 'Plombier', 'Electronician': 'Électronicien', 'Reeferman': 'Frigoriste', 'IT (Computer officer)': 'IT (informaticien)',
  'Bosco': 'Bosco', 'Safety Officer': 'Safety Officer', 'OSSEO (Security & Environment Officer)': 'OSSEO (officier sûreté environnement)',
  // priorities, statuses, types
  'High': 'Haute', 'Medium': 'Moyenne', 'Low': 'Basse',
  'Created': 'Créé', 'In progress': 'En cours', 'On hold': 'En attente', 'Completed': 'Terminé',
  'Problem': 'Problème', 'Defect': 'Défaut', 'Improvement': 'Amélioration', 'Modification': 'Modification', 'Inspection': 'Contrôle', 'Patrol': 'Ronde',
  'English': 'Anglais', 'French': 'Français', 'German': 'Allemand', 'Spanish': 'Espagnol', 'Italian': 'Italien', 'Portuguese': 'Portugais', 'Dutch': 'Néerlandais', 'Russian': 'Russe', 'Chinese': 'Chinois', 'Japanese': 'Japonais', 'Arabic': 'Arabe',
  'Waiting for spare part': 'Attente pièce', 'Waiting for access / cabin occupied': 'Attente d\'accès / cabine occupée', 'Waiting for another trade': 'Attente d\'un autre corps de métier', 'Waiting for port / shipyard': 'Attente escale / chantier', 'Needs manager decision': 'Décision d\'un manager nécessaire', 'Other': 'Autre',
  // journal
  'Job reported': 'Job signalé', 'Hold updated': 'Mise en attente modifiée', 'Checked by manager': 'Vérifié par un manager', 'Reopened': 'Réouvert', 'Deleted': 'Supprimé', 'Restored': 'Restauré', 'Work resumed': 'Reprise du travail',
  'person in charge': 'responsable', 'technicians': 'techniciens', 'priority': 'priorité', 'due date': 'échéance', 'title': 'titre', 'type': 'type', 'description': 'description', 'location': 'localisation', 'photos': 'photos', 'reported by': 'signalé par', 'passenger': 'passager', 'none': 'aucun',
  'Photo annotated': 'Photo annotée', 'Photo caption changed': 'Légende de photo modifiée', 'Photo deleted': 'Photo supprimée', '(photo)': '(photo)',
  // sync, relay, sign-in
  'This device is not linked to the ship relay.': 'Cet appareil n\'est pas relié au relais du navire.',
  'The relay did not answer in time.': 'Le relais n\'a pas répondu à temps.', 'Relay unreachable (no network?).': 'Relais injoignable (pas de réseau ?).', 'Relay error': 'Erreur du relais',
  'Offline: changes stay on this device and will be sent when the network is back.': 'Hors ligne : les modifications restent sur l\'appareil et partiront au retour du réseau.',
  'The data comes from a newer version of the app: please update (Settings › Check for updates).': 'Les données viennent d\'une version plus récente : mettez l\'application à jour (Paramètres › Rechercher une mise à jour).',
  'Too many simultaneous changes — will retry shortly.': 'Trop de modifications simultanées — nouvel essai dans un instant.',
  'This device is not authorised (link revoked or invalid). Ask a manager for a new link.': 'Cet appareil n\'est pas autorisé (lien révoqué ou invalide). Demandez un nouveau lien à un manager.',
  'This device is not authorised.': 'Cet appareil n\'est pas autorisé.',
  'No PIN has been set for this profile yet. Ask a manager.': 'Aucun PIN n\'est encore défini pour ce profil. Demandez à un manager.',
  'Profile locked after too many wrong PINs. A manager must set a new PIN.': 'Profil bloqué après trop d\'erreurs de PIN. Un manager doit définir un nouveau PIN.',
  'Manager PIN required': 'PIN d\'un manager nécessaire', 'Manager profile required': 'Profil manager nécessaire', 'The PIN must be 4 digits.': 'Le PIN doit comporter 4 chiffres.',
  'You cannot revoke the device you are using.': 'Impossible de révoquer l\'appareil utilisé.',
  '⟳ Retry': '⟳ Réessayer', 'Who is signing in?': 'Qui se connecte ?', 'Search a name or function': 'Rechercher un nom ou une fonction',
  'Demo mode — data stays on this device. PIN of every demo profile:': 'Mode démo — les données restent sur cet appareil. PIN de tous les profils de démo :',
  'Link this device': 'Relier cet appareil', 'Open the': 'Ouvrez le', 'invitation link': 'lien d\'invitation',
  'sent by a manager (WhatsApp, e-mail or QR code) on this device. It looks like:': 'envoyé par un manager (WhatsApp, e-mail ou QR code) sur cet appareil. Il ressemble à :',
  'Or paste the link here': 'Ou collez le lien ici', 'Just looking?': 'Simple visite ?', 'Try the demo': 'Essayer la démo', '(example data, stays on this device)': '(données d\'exemple, restent sur cet appareil)',
  'Your profile has been deactivated by a manager.': 'Votre profil a été désactivé par un manager.', 'Wrong PIN.': 'PIN incorrect.', 'No PIN for this profile.': 'Pas de PIN pour ce profil.',
  'First sign-in on this device: the network is needed once.': 'Première connexion sur cet appareil : le réseau est nécessaire une fois.',
  'Confirm with your PIN': 'Confirmez avec votre PIN', 'Your current PIN': 'Votre PIN actuel', 'A network connection is needed to set a PIN.': 'Une connexion réseau est nécessaire pour définir un PIN.',
  'Easy to guess: prefer another PIN.': 'Facile à deviner : préférez un autre PIN.', 'Type the new PIN again': 'Retapez le nouveau PIN', 'The two PINs differ.': 'Les deux PIN sont différents.',
  '⟳ Loading the crew list…': '⟳ Chargement de la liste de l\'équipage…', 'Loading the crew list…': 'Chargement de la liste de l\'équipage…', 'Offline: the crew list will load when the network is back.': 'Hors ligne : la liste de l\'équipage se chargera au retour du réseau.',
  'This is not an invitation link.': 'Ce n\'est pas un lien d\'invitation.', 'Delete': 'Effacer', 'Back': 'Retour',
  // home, lists
  'Due today': 'Échéance aujourd\'hui', '✔ To check': '✔ À vérifier', '✔ Checked': '✔ Vérifié', 'Part late': 'Pièce en retard', 'No active job.': 'Aucun job actif.',
  '＋ New job': '＋ Nouveau job', '🖨 Work lists': '🖨 Listes de travail', '👥 Crew': '👥 Équipage', 'Active jobs': 'Jobs actifs', 'Overdue': 'En retard', 'HZD / PAX': 'HZD / PAX',
  'Completed — to check': 'Terminés — à vérifier', 'Urgent & overdue': 'Urgents et en retard', 'All →': 'Tout →', 'late': 'en retard', 'None.': 'Aucun.',
  'Active jobs by person in charge': 'Jobs actifs par responsable', 'By technician': 'Par technicien', 'Red: overdue.': 'Rouge : en retard.',
  'Report a problem': 'Signaler un problème', 'Photo, place on the plan, priority — 1 minute': 'Photo, lieu sur le plan, priorité — 1 minute', 'Recently completed': 'Terminés récemment',
  '＋ Report a problem': '＋ Signaler un problème', '⌖ Plan': '⌖ Plan', 'My jobs': 'Mes jobs', 'My jobs to do': 'Mes jobs à faire', 'Completed by me': 'Terminés par moi',
  'All priorities': 'Toutes priorités', 'HZD + PAX': 'HZD + PAX', 'All persons in charge': 'Tous responsables', 'All technicians': 'Tous techniciens', 'All decks': 'Tous ponts',
  '🖨 Export this list': '🖨 Exporter cette liste', 'Search (title, number, place, text…)': 'Rechercher (titre, n°, lieu, texte…)',
  'Ship plan not downloaded yet': 'Plan du navire pas encore téléchargé', 'The plan downloads automatically (4.6 MB) when the device has Internet access, then stays available offline.': 'Le plan se télécharge automatiquement (4,6 Mo) dès que l\'appareil a accès à Internet, puis reste disponible hors ligne.',
  '⟳ Download now': '⟳ Télécharger maintenant', '⇪ Import a ship plan file': '⇪ Importer un fichier de plan', 'Show completed': 'Afficher les terminés', '＋ Job here': '＋ Job ici', 'No job in this space.': 'Aucun job dans ce local.',
  'Today': 'Aujourd\'hui', 'Next 14 days': '14 prochains jours', 'Nothing due.': 'Aucune échéance.', 'Not assigned': 'Non attribué', '(no title)': '(sans titre)', 'Nothing here.': 'Rien ici.',
  'Home': 'Accueil', 'No urgent job. 👍': 'Aucun job urgent. 👍', 'Nothing to check.': 'Rien à vérifier.', 'No open report.': 'Aucun signalement en cours.', 'Nothing yet.': 'Rien pour l\'instant.', 'No job for you. 👍': 'Aucun job pour vous. 👍',
  'Active': 'Actifs', 'To check': 'À vérifier', 'No person in charge': 'Sans responsable', 'All': 'Tous', '🗑 Deleted': '🗑 Supprimés', 'Active (my trade)': 'Actifs (mon métier)',
  'Jobs': 'Jobs', 'My reports': 'Mes signalements', 'No job matches these filters.': 'Aucun job ne correspond aux filtres.', 'Jobs — Le Commandant Charcot': 'Jobs — Le Commandant Charcot',
  'Ship plan': 'Plan du navire', 'Ship plan installed': 'Plan du navire installé', 'Download failed: check the Internet connection.': 'Téléchargement impossible : vérifiez la connexion Internet.',
  'Due dates': 'Échéances', 'Mon': 'Lun', 'Tue': 'Mar', 'Wed': 'Mer', 'Thu': 'Jeu', 'Fri': 'Ven', 'Sat': 'Sam', 'Sun': 'Dim', 'Nothing due that day.': 'Aucune échéance ce jour.',
  'Previous month': 'Mois précédent', 'Next month': 'Mois suivant', 'New — not seen yet': 'Nouveaux — pas encore vus',
  // job sheet
  'Show original': 'Voir l\'original', 'Show annotated': 'Voir l\'annotée', 'annotated': 'annotée', 'Camera': 'Photo', 'Gallery': 'Galerie', '📷 Take a photo': '📷 Prendre une photo', '🖼 From the gallery': '🖼 Depuis la galerie',
  'Back to the jobs': 'Retour aux jobs', '‹ Jobs': '‹ Jobs', 'DELETED': 'SUPPRIMÉ', 'Person in charge': 'Responsable', 'Priority': 'Priorité', 'Passenger': 'Passager', 'Type': 'Type', 'Description': 'Description', 'Location': 'Localisation', 'Not located.': 'Non localisé.',
  'Reported by': 'Signalé par', 'Created by': 'Créé par', 'Due': 'Échéance', 'Technician(s)': 'Technicien(s)',
  '▶ Start': '▶ Commencer', '▶ Resume': '▶ Reprendre', '✔ Complete': '✔ Terminer', '✔ Mark as checked': '✔ Marquer vérifié', '↺ Reopen': '↺ Réouvrir', '💬 Comment': '💬 Commentaire', '📷 Photo': '📷 Photo', '👤 Assign': '👤 Attribuer', '✎ Edit': '✎ Modifier', '🖨 Export / send': '🖨 Exporter / envoyer', '↺ Restore': '↺ Restaurer',
  '⏸ On hold': '⏸ En attente', 'Reason': 'Motif', 'Details': 'Détails', 'Spare part': 'Pièce de rechange', 'Expected': 'Prévu', 'Since': 'Depuis', '✔ Completed': '✔ Terminé', 'On': 'Le', 'By': 'Par', 'Parts used': 'Pièces utilisées', 'Checked': 'Vérifié', 'Work done': 'Travail effectué', 'History': 'Historique',
  'Work done *': 'Travail effectué *', 'What was done, parts replaced, tests…': 'Ce qui a été fait, pièces changées, essais…', 'e.g. 1 × tap cartridge, 2 m cable…': 'ex : 1 cartouche de robinet, 2 m de câble…', '📷 “After” photo': '📷 Photo « après »',
  'Reason *': 'Motif *', '— choose —': '— choisir —', 'Justification *': 'Justification *', 'Why the job cannot go on, what is needed…': 'Pourquoi le job ne peut pas avancer, ce qu\'il faut…', 'Designation': 'Désignation', 'Supplier': 'Fournisseur', 'Order / requisition no.': 'N° de commande / réquisition', 'Expected date (optional)': 'Date prévue (facultatif)',
  'Comment': 'Commentaire', 'Information, progress, question…': 'Information, avancement, question…', '📷 Attach a photo': '📷 Joindre une photo', 'No technician profile for this function yet (Crew).': 'Aucun profil technicien pour cette fonction (Équipage).',
  'Title *': 'Titre *', 'e.g. Leak under washbasin cabin 412': 'ex : Fuite sous lavabo cabine 412', '❔ Don\'t know': '❔ Je ne sais pas', 'Passenger name': 'Nom du passager', 'Cabin': 'Cabine', 'Language spoken': 'Langue parlée', 'e.g. German': 'ex : Allemand', 'e.g. 412': 'ex : 412', 'Mr / Mrs …': 'M. / Mme …',
  'Photos': 'Photos', 'Report date': 'Date du signalement', 'Due date': 'Date d\'échéance', 'Who saw the problem (crew, guest…)': 'Qui a vu le problème (équipage, passager…)', 'What is wrong, since when, risks…': 'Ce qui ne va pas, depuis quand, risques…',
  'Cancel': 'Annuler', '💾 Save': '💾 Enregistrer', 'Ship plan not downloaded yet —': 'Plan du navire pas encore téléchargé —', 'download it': 'le télécharger', 'No location': 'Aucun emplacement', 'Place (e.g. cabin 412, laundry, deck 6 port side…)': 'Lieu (ex : cabine 412, laverie, pont 6 bâbord…)', 'Details (port side, near the door…)': 'Précision (bâbord, près de la porte…)',
  'Photo not available': 'Photo indisponible', 'Photo not available offline': 'Photo indisponible hors ligne', 'Close': 'Fermer', '🗑 Delete': '🗑 Supprimer', '✎ Caption': '✎ Légende', '➚ Annotate': '➚ Annoter', 'Photo caption': 'Légende de la photo', 'Delete this photo?': 'Supprimer cette photo ?',
  'Add a photo': 'Ajouter une photo', 'Job not found.': 'Job introuvable.', 'Job seen: status set to “In progress”': 'Job vu : statut passé « En cours »', 'Update hold': 'Modifier l\'attente', 'Put on hold': 'Mettre en attente',
  'Checked — note (optional)': 'Vérifié — remarque (facultatif)', 'Marked as checked': 'Marqué vérifié', 'Reason for reopening': 'Motif de réouverture', 'Please give a reason.': 'Indiquez un motif.',
  'Delete this job? A manager can restore it (Jobs › Deleted).': 'Supprimer ce job ? Un manager peut le restaurer (Jobs › Supprimés).', '✓ photo added': '✓ photo ajoutée', '✓ photo attached': '✓ photo jointe',
  'Describe briefly the work done.': 'Décrivez brièvement le travail effectué.', 'Job completed': 'Job terminé', 'Save': 'Enregistrer', 'Choose a reason.': 'Choisissez un motif.', 'A justification is mandatory.': 'Une justification est obligatoire.',
  'technician of the function': 'technicien de la fonction', 'This job cannot be edited.': 'Ce job ne peut pas être modifié.', 'New job': 'Nouveau job', 'Choose the person in charge first.': 'Choisissez d\'abord le responsable.',
  'Annotate the photo now (arrow, circle, text)?': 'Annoter la photo maintenant (flèche, cercle, texte) ?', 'Annotate': 'Annoter', 'Change': 'Modifier', 'Choose on the plan': 'Choisir sur le plan', 'Discard this form?': 'Abandonner la saisie ?', 'Discard': 'Abandonner',
  'Give the job a title.': 'Donnez un titre au job.', 'Job saved': 'Job enregistré', 'Locate on the plan': 'Localiser sur le plan', 'Tap the plan to place the point.': 'Touchez le plan pour placer le point.', '✔ OK': '✔ Valider', 'Clear': 'Effacer',
  // crew, devices
  'Crew profiles': 'Profils de l\'équipage', '＋ New profile': '＋ Nouveau profil', '📱 Devices': '📱 Appareils', 'Each person signs in on any linked device with a 4-digit PIN. Profiles:': 'Chacun se connecte sur n\'importe quel appareil relié avec un PIN à 4 chiffres. Profils :',
  'sees and manages every job;': 'voit et gère tous les jobs ;', 'reports jobs;': 'signale des jobs ;', 'sees and completes the jobs of their function.': 'voit et termine les jobs de sa fonction.', '🔑 PIN': '🔑 PIN', 'No profile.': 'Aucun profil.', 'deactivated': 'désactivé',
  '📷 Photo ': '📷 Photo ', '✕ No photo': '✕ Sans photo', 'Name *': 'Nom *', 'Function *': 'Fonction *', 'Icon (when there is no photo)': 'Icône (sans photo)', 'E-mail (optional, to send work lists)': 'E-mail (facultatif, pour envoyer les listes de travail)',
  'Active (uncheck when the person disembarks)': 'Actif (décocher au débarquement)', 'After saving, set the PIN (🔑) — a network connection is needed.': 'Après enregistrement, définissez le PIN (🔑) — une connexion réseau est nécessaire.', 'First name LAST NAME': 'Prénom NOM',
  'Linked devices': 'Appareils reliés', '＋ New invitation link': '＋ Nouveau lien d\'invitation', 'Loading…': 'Chargement…', 'Demo mode: no relay, no device links.': 'Mode démo : pas de relais, pas de liens d\'appareil.', 'PIN needed.': 'PIN nécessaire.', 'this device': 'cet appareil', 'Revoke': 'Révoquer',
  'A device (ship PC, phone, tablet) can use LCC Maintenance only after opening an': 'Un appareil (PC du bord, téléphone, tablette) ne peut utiliser LCC Maintenance qu\'après avoir ouvert un', '. Create one link per device or per group of devices; revoke it when a device is lost or leaves the ship.': '. Créez un lien par appareil ou par groupe d\'appareils ; révoquez-le si un appareil est perdu ou quitte le bord.',
  'Open this link': 'Ouvrez ce lien', 'on the device': 'sur l\'appareil', ', then install the app (⋮ › Install / Add to home screen).': ', puis installez l\'application (⋮ › Installer / Ajouter à l\'écran d\'accueil).', '(Chrome)': '(Chrome)',
  '⧉ Copy': '⧉ Copier', '📤 Share': '📤 Partager', '✉ E-mail': '✉ E-mail', 'Keep this link within the crew: anyone who has it can reach the jobs (a PIN is still needed to sign in).': 'Gardez ce lien au sein de l\'équipage : quiconque l\'a peut joindre les jobs (un PIN reste nécessaire pour se connecter).',
  'Work lists': 'Listes de travail', 'PDF / Word list of the jobs to do, most urgent first, to give or send to a technician.': 'Liste PDF / Word des jobs à faire, les plus urgents d\'abord, à remettre ou envoyer à un technicien.', 'Include photos': 'Inclure les photos', 'Include jobs on hold': 'Inclure les jobs en attente',
  'Per technician': 'Par technicien', '🖨 List': '🖨 Liste', 'No technician profile yet (Crew).': 'Aucun profil technicien (Équipage).', 'Per person in charge (whole function)': 'Par responsable (toute la fonction)', 'Maintenance report': 'Rapport de maintenance', 'From': 'Du', '🖨 Report': '🖨 Rapport',
  'My profile': 'Mon profil', '📷 My photo': '📷 Ma photo', '🙂 My icon': '🙂 Mon icône', '🔑 Change my PIN': '🔑 Changer mon PIN', 'Appearance': 'Apparence', 'Theme': 'Thème', 'Text size': 'Taille du texte', 'Dictation language': 'Langue de la dictée', 'Language': 'Langue',
  'This device': 'Cet appareil', 'Lock automatically after': 'Verrouiller automatiquement après', 'On shared PCs keep a short delay: the next person signs in with their own PIN.': 'Sur les PC partagés, gardez un délai court : la personne suivante se connecte avec son PIN.',
  'Sync': 'Synchro', 'Last sync': 'Dernière synchro', 'Version': 'Version', '⟳ Sync now': '⟳ Synchroniser', '✨ Check for updates': '✨ Rechercher une mise à jour', '⌖ Ship plan': '⌖ Plan du navire', '⏏ Unlink this device': '⏏ Délier cet appareil',
  'Former LCC Staff data': 'Anciennes données LCC Staff', 'Imports the fiches of LCC Staff (version 1) found on this device as jobs.': 'Importe en jobs les fiches LCC Staff (version 1) présentes sur cet appareil.', '⇪ Import LCC Staff fiches': '⇪ Importer les fiches LCC Staff',
  'New profile': 'Nouveau profil', 'Name required.': 'Nom obligatoire.', 'You cannot deactivate your own profile.': 'Vous ne pouvez pas désactiver votre propre profil.', 'Set PIN': 'Définir le PIN', 'Devices': 'Appareils', 'Name of the device(s)': 'Nom du ou des appareils',
  'e.g. Reception PC, Plumber phone, Crew phones': 'ex : PC Réception, téléphone Plombier, téléphones équipage', 'Revoke this link? The devices using it will stop synchronising.': 'Révoquer ce lien ? Les appareils qui l\'utilisent ne se synchroniseront plus.', 'Link revoked': 'Lien révoqué',
  'Network needed to list the devices.': 'Réseau nécessaire pour lister les appareils.', 'Invitation link': 'Lien d\'invitation', 'Link copied': 'Lien copié', 'Work lists & reports': 'Listes de travail et rapports', 'Maintenance report — Le Commandant Charcot': 'Rapport de maintenance — Le Commandant Charcot',
  'Settings': 'Paramètres', '☀ Day': '☀ Jour', '☾ Night': '☾ Nuit', '● Bridge (red)': '● Passerelle (rouge)', 'Small': 'Petite', 'Normal': 'Normale', 'Large': 'Grande', 'Extra large': 'Très grande',
  '2 minutes': '2 minutes', '5 minutes': '5 minutes', '15 minutes': '15 minutes', '1 hour': '1 heure', '8 hours': '8 heures', 'Never (personal device)': 'Jamais (appareil personnel)', 'not downloaded': 'non téléchargé', 'My icon': 'Mon icône', 'Default icon': 'Icône par défaut', 'My PIN': 'Mon PIN',
  'Some changes have not been sent yet. They will be lost.': 'Des modifications n\'ont pas encore été envoyées. Elles seront perdues.', 'Continue': 'Continuer', 'Unlink this device? Its local copy is erased; a new invitation link will be needed.': 'Délier cet appareil ? Sa copie locale est effacée ; un nouveau lien d\'invitation sera nécessaire.', 'Unlink': 'Délier',
  'All LCC Staff fiches are already imported.': 'Toutes les fiches LCC Staff sont déjà importées.', 'No LCC Staff data on this device.': 'Aucune donnée LCC Staff sur cet appareil.', 'Import': 'Importer', 'Imported from LCC Staff': 'Importé de LCC Staff', 'Closed in LCC Staff': 'Clôturé dans LCC Staff',
  // app
  'Display error': 'Erreur d\'affichage', 'Update': 'Mettre à jour', 'Retry': 'Réessayer', '⟳ Linking this device…': '⟳ Liaison de cet appareil…', 'Use an up-to-date Google Chrome and open the app from its web address.': 'Utilisez Google Chrome à jour et ouvrez l\'application depuis son adresse web.',
  'Dashboard': 'Tableau de bord', 'Plan': 'Plan', 'Lists': 'Listes', 'Reports': 'Signalements', 'Dates': 'Échéances', 'Crew & PINs': 'Équipage et PIN', 'Discard the form being filled in?': 'Abandonner la saisie en cours ?',
  'Day theme': 'Thème jour', 'Night theme': 'Thème nuit', 'Bridge mode (red)': 'Mode passerelle (rouge)', 'Demo — data on this device only': 'Démo — données sur cet appareil uniquement', 'Device not linked': 'Appareil non relié', 'Up to date': 'À jour',
  'Changes waiting to be sent': 'Modifications en attente d\'envoi', 'Synchronising…': 'Synchronisation…', 'Offline — changes will be sent when the network is back': 'Hors ligne — envoi au retour du réseau', 'Device link revoked': 'Lien de l\'appareil révoqué', 'Sync error': 'Erreur de synchro',
  'Ask a manager for a new invitation link.': 'Demandez un nouveau lien d\'invitation à un manager.', 'Invalid invitation link.': 'Lien d\'invitation invalide.', 'Device linked ✔': 'Appareil relié ✔', 'No Internet connection: cannot check.': 'Pas de connexion Internet : vérification impossible.',
  'Looking for an update…': 'Recherche d\'une mise à jour…', 'New version found: the “Update” banner will appear.': 'Nouvelle version trouvée : le bandeau « Mettre à jour » va apparaître.', 'Lock / switch user': 'Verrouiller / changer d\'utilisateur', 'Synchronise': 'Synchroniser', 'Menu': 'Menu',
  'Day / Night / Bridge': 'Jour / Nuit / Passerelle', 'Theme (day / night / bridge)': 'Thème (jour / nuit / passerelle)', 'Main menu': 'Menu principal', 'Navigation': 'Navigation',
  // documents
  'No.': 'N°', 'Job / location': 'Job / lieu', 'In charge': 'Responsable', 'Status': 'Statut', 'not yet': 'pas encore', 'After': 'Après', 'Date': 'Date', 'Event': 'Événement', 'Job sheet': 'Fiche job', 'All trades': 'Tous métiers', 'No job to do.': 'Aucun job à faire.',
  'Done: ☐   Remarks: ________________________________________________': 'Fait : ☐   Remarques : ________________________________________________', 'Work list': 'Liste de travail', 'Job list': 'Liste de jobs', 'Jobs reported': 'Jobs signalés', 'Jobs completed': 'Jobs terminés',
  'By person in charge': 'Par responsable', 'Completed in period': 'Terminés sur la période', 'Job': 'Job', 'Completed in the period': 'Terminés sur la période', 'Completed by': 'Terminé par', 'All active jobs': 'Tous les jobs actifs', 'Details ': 'Détails',
  '🖨 PDF / print': '🖨 PDF / imprimer', '📄 Word (.docx)': '📄 Word (.docx)', '📤 Share (Gmail, WhatsApp…)': '📤 Partager (Gmail, WhatsApp…)', 'Send by e-mail': 'Envoyer par e-mail', 'No crew member with an e-mail address (Crew page).': 'Aucun membre d\'équipage avec une adresse e-mail (page Équipage).',
  'Other addresses (comma separated)': 'Autres adresses (séparées par des virgules)', 'The e-mail opens in your mail app with the text. To include the photos, use “Share” (phone) or attach the Word / PDF file.': 'L\'e-mail s\'ouvre dans votre messagerie avec le texte. Pour joindre les photos, utilisez « Partager » (téléphone) ou joignez le fichier Word / PDF.',
  '✉ Prepare the e-mail': '✉ Préparer l\'e-mail', 'Sharing not available: the Word file has been downloaded.': 'Partage indisponible : le fichier Word a été téléchargé.', 'Export / send': 'Exporter / envoyer', 'Word document saved in Downloads': 'Document Word enregistré dans Téléchargements',
  'No recipient selected. Open the e-mail anyway?': 'Aucun destinataire choisi. Ouvrir l\'e-mail quand même ?', 'Open': 'Ouvrir', 'Confirm': 'Confirmer', 'Please confirm': 'Confirmation', 'OK': 'Valider',
  'Microphone blocked: allow the microphone in Chrome.': 'Micro refusé : autorisez le micro dans Chrome.', 'Dictation is not available offline on this device.': 'Dictée indisponible hors ligne sur cet appareil.', 'Voice dictation': 'Dictée vocale',
  // plan, pack, annotation
  'BOW ▶': 'AVANT ▶', '▲ BOW': '▲ AVANT', 'No space found': 'Aucun local trouvé', 'Search a space (e.g. laundry, 4.12, galley…)': 'Rechercher un local (ex : laundry, 4.12, galley…)', 'Search a space': 'Rechercher un local', 'Zoom in': 'Zoomer', 'Zoom out': 'Dézoomer', 'Fit': 'Ajuster',
  'Technical': 'Technique', 'Machinery': 'Machine', 'Stairway': 'Escalier', 'Outdoor': 'Extérieur', 'Public': 'Public', 'Galley': 'Cuisine', 'Bridge': 'Passerelle', 'Cabin / accommodation': 'Cabine / logement', 'Storage': 'Stockage',
  'The ship plan has not been downloaded to this device yet.': 'Le plan du navire n\'a pas encore été téléchargé sur cet appareil.', 'Ship plan not downloaded': 'Plan du navire non téléchargé', 'This is not an LCC ship plan file.': 'Ce n\'est pas un fichier de plan LCC.',
  'It downloads automatically (4.6 MB) when the app starts with Internet access, then stays available offline. You can also import a ship plan file (': 'Il se télécharge automatiquement (4,6 Mo) au lancement avec accès Internet, puis reste disponible hors ligne. Vous pouvez aussi importer un fichier de plan (',
  'Later': 'Plus tard', '⟳ Download': '⟳ Télécharger', '⇪ Import a file': '⇪ Importer un fichier', '✔ Save': '✔ Enregistrer', 'Text to add': 'Texte à ajouter', 'e.g. leak here': 'ex : fuite ici', 'Discard the annotations?': 'Abandonner les annotations ?',
  'Arrow': 'Flèche', 'Circle': 'Cercle', 'Rectangle': 'Rectangle', 'Free line': 'Trait libre', 'Text': 'Texte', 'Thickness': 'Épaisseur', 'Undo': 'Annuler', 'Close without saving': 'Fermer sans enregistrer', '▁ thin': '▁ fin', '▂ medium': '▂ moyen', '▃ thick': '▃ épais',
  'Annotate photo': 'Annoter la photo', 'Unreadable photo': 'Photo illisible', 'cabin': 'cabine', '📷 Scan the QR code': '📷 Scanner le QR code', 'Scan the QR code': 'Scanner le QR code', 'Scan the invitation QR code': 'Scanner le QR code d\'invitation', 'Starting the camera…': 'Démarrage de l\'appareil photo…', '📷 Use a photo of the code': '📷 Utiliser une photo du code', 'Reading the photo…': 'Lecture de la photo…', 'No QR code found in this photo. Take it closer, flat and sharp.': 'Aucun QR code trouvé sur cette photo. Prenez-la plus près, bien à plat et nette.', 'No camera here: use a photo of the code, or paste the link.': 'Pas d\'appareil photo ici : utilisez une photo du code, ou collez le lien.', 'Camera refused: allow it in the browser settings, or use a photo of the code.': 'Appareil photo refusé : autorisez-le dans les réglages du navigateur, ou utilisez une photo du code.', 'Point the camera at the QR code.': 'Visez le QR code avec l\'appareil photo.', 'This QR code opens the app but is not an invitation link: ask a manager for the invitation QR code.': 'Ce QR code ouvre l\'application mais ce n\'est pas un lien d\'invitation : demandez à un manager le QR code d\'invitation.', 'This QR code is not an invitation link.': 'Ce QR code n\'est pas un lien d\'invitation.', 'User guide': 'Guide d\'utilisation', 'One page to explain LCC Maintenance to the crew: print it or send it.': 'Une page pour expliquer LCC Maintenance à l\'équipage : à imprimer ou à envoyer.', '📄 User guide (PDF)': '📄 Guide d\'utilisation (PDF)', '✔ Guest informed': '✔ Client informé', '🛎 Guest to inform': '🛎 Client à informer', 'Guest to inform': 'Client à informer', 'Passenger job completed.': 'Job passager terminé.', 'Reception will inform the guest.': 'La Réception informera le client.', 'Guest informed — note (optional)': 'Client informé — remarque (facultatif)', 'e.g. phoned the cabin, guest satisfied': 'ex. appel en cabine, client satisfait', 'Guest informed ✔': 'Client informé ✔', 'Guest informed': 'Client informé', 'These passenger problems are fixed: tell the guest, then confirm.': 'Ces problèmes passagers sont réglés : prévenez le client, puis confirmez.', '⚠ Possibly already reported': '⚠ Peut-être déjà signalé', 'Possibly already reported:': 'Peut-être déjà signalé :', 'Create a new job anyway?': 'Créer quand même un nouveau job ?', 'Create anyway': 'Créer quand même', 'same space': 'même local', 'same cabin': 'même cabine', 'similar title': 'titre proche', 'Check before creating a new job: you can add a comment or a photo to the existing one.': 'Vérifiez avant de créer un nouveau job : vous pouvez ajouter un commentaire ou une photo à celui qui existe.', 'Open this job': 'Ouvrir ce job', 'Smartphone or tablet: scan this code with the camera.': 'Smartphone ou tablette : scannez ce code avec l\'appareil photo.', 'Scan with the phone camera': 'Scannez avec l\'appareil photo du téléphone', 'Share the app': 'Partager l\'application', 'Address of LCC Maintenance, to open it on another PC, smartphone or tablet:': 'Adresse de LCC Maintenance, pour l\'ouvrir sur un autre PC, smartphone ou tablette :', '⧉ Copy the link': '⧉ Copier le lien', 'Another person on this device:': 'Une autre personne sur cet appareil :', 'lock it (padlock) and sign in with their profile and PIN. Nothing to install.': 'verrouillez (cadenas) et connectez-vous avec son profil et son PIN. Rien à installer.', 'A new PC or smartphone:': 'Un nouveau PC ou smartphone :', 'open this address and install the app. The first time, the device must be linked to the ship with an': 'ouvrez cette adresse et installez l\'application. La première fois, l\'appareil doit être relié au navire avec un', 'given by a manager.': 'donné par un manager.', 'Ask the Staff Captain, the Chief Engineer or the Admin for an invitation link.': 'Demandez un lien d\'invitation au Second Capitaine, au Chef mécanicien ou à l\'Admin.', 'Network needed.': 'Réseau nécessaire.', 'Show on the plan': 'Afficher sur le plan', 'View': 'Affichage', 'Month': 'Mois', 'Week': 'Semaine', 'List': 'Liste', 'Dates shown': 'Dates affichées', 'Creation dates': 'Dates de création', 'Both': 'Les deux', 'Sort by': 'Trier par', 'Creation date': 'Date de création', 'Job number': 'Numéro de job', 'Filters': 'Filtres', 'due date': 'échéance', '✚ creation date': '✚ date de création', 'Nothing this month.': 'Rien ce mois-ci.', 'No job created that day.': 'Aucun job créé ce jour-là.', 'Your PIN has changed: sign in again with the new PIN.': 'Votre PIN a changé : reconnectez-vous avec le nouveau PIN.', 'Typical problems — tap to fill in:': 'Problèmes types — touchez pour remplir :', 'Hazard': 'Danger', 'Passenger impact': 'Impact passager', 'Crew impact': 'Impact équipage', 'All categories': 'Toutes catégories', 'All levels': 'Tous niveaux', '✕ Reset filters': '✕ Effacer les filtres', '☑ Select jobs': '☑ Sélectionner des jobs', 'Select all': 'Tout sélectionner', 'Done': 'Terminer', 'Select at least one job.': 'Sélectionnez au moins un job.', 'Selected jobs': 'Jobs sélectionnés', 'Job sheets': 'Fiches job', 'Work lists & reports': 'Listes de travail et rapports', 'Crew profiles': 'Profils de l\'équipage', 'Devices': 'Appareils', 'Instructions': 'Consignes', 'For the technician: access, safety, key, contact, parts…': 'Pour le technicien : accès, sécurité, clé, contact, pièces…', 'Report date and time': 'Date et heure du signalement', '👁 Show PINs': '👁 Afficher les PIN', '🙈 Hide PINs': '🙈 Masquer les PIN', 'Network needed to show the PINs.': 'Réseau nécessaire pour afficher les PIN.', 'Set before this function existed: use 🔑 PIN to give a new one.': 'Défini avant cette fonction : utilisez 🔑 PIN pour en donner un nouveau.', 'No PIN yet': 'Pas encore de PIN', 'Locked: set a new PIN': 'Bloqué : définir un nouveau PIN', '(optional — the function is shown when empty)': '(facultatif — la fonction s\'affiche si vide)', 'Storage': 'Stockage', 'this device (demo)': 'cet appareil (démo)', '📲 Install the app': '📲 Installer l\'application', 'Install LCC Maintenance': 'Installer LCC Maintenance', 'LCC Maintenance is installed.': 'LCC Maintenance est installée.', 'Open this page in': 'Ouvrez cette page dans', 'Tap': 'Touchez', 'Choose': 'Choisissez', 'then': 'puis', 'Share': 'Partager', 'Add to Home Screen': 'Sur l\'écran d\'accueil', 'Add': 'Ajouter', 'On iPhone the installed app has its own storage: if it asks to link the device, paste the invitation link again (“Or paste the link here”).': 'Sur iPhone, l\'application installée a son propre stockage : si elle demande de relier l\'appareil, collez de nouveau le lien d\'invitation (« Ou collez le lien ici »).', 'In': 'Dans', 'tap the menu': 'touchez le menu', 'Install app': 'Installer l\'appli', 'Add to Home screen': 'Ajouter à l\'écran d\'accueil', 'Install': 'Installer', 'or': 'ou', 'click the install icon at the right of the address bar': 'cliquez sur l\'icône d\'installation à droite de la barre d\'adresse', 'Or: Chrome menu': 'Ou : menu Chrome', 'Cast, save and share': 'Caster, enregistrer et partager', 'Install page as app': 'Installer la page en tant qu\'application', 'Edge menu': 'menu Edge', 'Apps': 'Applications', 'Install this site as an app': 'Installer ce site en tant qu\'application', 'The app then opens in its own window, with a shortcut on the desktop and in the Start menu.': 'L\'application s\'ouvre alors dans sa propre fenêtre, avec un raccourci sur le bureau et dans le menu Démarrer.', '(square with an arrow).': '(carré avec une flèche).', '(or': '(ou', 'My trades': 'Mes métiers', 'All jobs': 'Tous les jobs', 'Responsible by default for': 'Responsable par défaut de', 'Managers always see every job; these trades are shown first (dashboard, job list, notifications). None selected = overview of all trades.': 'Les managers voient toujours tous les jobs ; ces métiers sont affichés par défaut (tableau de bord, liste, notifications). Aucun choisi = vue d\'ensemble de tous les métiers.', 'Who saw the problem? (empty = you)': 'Qui a constaté le problème ? (vide = vous)', '🙋 Me': '🙋 Moi', 'Butler': 'Majordome', 'Guest': 'Passager', 'Crew member': 'Membre d\'équipage', 'Category': 'Catégorie', 'Category *': 'Catégorie *', '(optional — Low by default)': '(facultatif — Basse par défaut)', 'Choose a category: HZD, PAX or Crew.': 'Choisissez une catégorie : HZD, PAX ou Crew.', 'My reports in progress': 'Mes signalements en cours', 'No technician selected: every': 'Aucun technicien choisi : chaque', 'sees the job as theirs.': 'voit le job comme le sien.', 'speaks': 'parle', 'Part:': 'Pièce :', 'Expected:': 'Prévu :', 'supplier': 'fournisseur', 'order': 'commande',
  // 2.8.0
  'Cruises': 'Croisières', '🏗 Technical stop —': '🏗 Arrêt technique —', '👷 Outside contractor —': '👷 Intervention extérieure —',
  'Cruise': 'Croisière',
  'Enter the cruise schedule': 'Saisissez le planning des croisières',
  'to follow the jobs per cruise.': 'pour suivre les jobs par croisière.',
  'Cruise in progress': 'Croisière en cours',
  "No cruise in progress today. Add the cruises or import the ship's schedule.": "Aucune croisière en cours aujourd'hui. Ajoutez les croisières ou importez l'itinéraire du navire.",
  'Schedule': 'Planning',
  'Each job belongs to the cruise during which it was reported: filter the jobs per cruise (Jobs page) and print the report of a cruise.': "Chaque job appartient à la croisière pendant laquelle il a été signalé : filtrez les jobs par croisière (page Jobs) et imprimez le rapport d'une croisière.",
  "⇪ Import the ship's itinerary (Excel)": "⇪ Importer l'itinéraire du navire (Excel)",
  '＋ Add a cruise': '＋ Ajouter une croisière',
  'Add a cruise': 'Ajouter une croisière',
  'Navigation export (e.g. MXPItineraryLCC.xls, .xlsx or .csv): cruise number, where the ship is each day, alongside / at anchor / at sea, ETA and ETD. Import it again when the itinerary changes: the cruises are updated.': "Export de la navigation (ex. MXPItineraryLCC.xls, .xlsx ou .csv) : numéro de croisière, où est le navire chaque jour, à quai / au mouillage / en mer, ETA et ETD. Réimportez-le quand l'itinéraire change : les croisières sont mises à jour.",
  'Maintenance Report (Excel)': 'Maintenance Report (Excel)',
  'The former Excel working list (one tab per trade: DATE, HOUR, REPORTER, LOCATION, WORKING LIST, COMMENTS): each line becomes a job. The same file can be imported again: nothing is duplicated.': "L'ancienne liste de travail Excel (un onglet par métier : DATE, HOUR, REPORTER, LOCATION, WORKING LIST, COMMENTS) : chaque ligne devient un job. Le même fichier peut être réimporté : rien n'est créé en double.",
  '⇪ Import a Maintenance Report': '⇪ Importer un Maintenance Report',
  'Import a Maintenance Report (Excel)': 'Importer un Maintenance Report (Excel)',
  'cruise(s)': 'croisière(s)',
  'call(s)': 'escale(s)',
  'already in the schedule (updated)': 'déjà au planning (mises à jour)',
  'Turnaround': 'Changement de passagers',
  "Import the ship's itinerary": "Importer l'itinéraire du navire",
  "Import the ship's schedule": 'Importer le planning du navire',
  'Kept: cruise number, where the ship is each day (alongside, at anchor, at sea), ETA and ETD. Pilot stations are left out.': 'Conservé : numéro de croisière, où est le navire chaque jour (à quai, au mouillage, en mer), ETA et ETD. Les stations de pilote sont ignorées.',
  'day': 'jour',
  'Still open': 'Encore ouverts',
  'Itinerary': 'Itinéraire',
  '🖨 Cruise report': '🖨 Rapport de croisière',
  'Cruise report': 'Rapport de croisière',
  '⬇ Maintenance Report (Excel)': '⬇ Maintenance Report (Excel)',
  'line(s)': 'ligne(s)',
  'tab(s)': 'onglet(s)',
  'new': 'nouveau',
  'from': 'de',
  'New jobs': 'Nouveaux jobs',
  'Open jobs now done': 'Jobs ouverts maintenant faits',
  'Already imported': 'Déjà importés',
  'already imported': 'déjà importé',
  'to complete': 'à terminer',
  'Mark the lines “done” as checked (no manager check needed)': 'Marquer les lignes « done » comme vérifiées (pas de vérification manager)',
  'Cabins → category PAX (other places: Crew)': 'Cabines → catégorie PAX (autres lieux : Crew)',
  'The COMMENTS column gives the status: done → Completed · no spare / waiting for spare → On hold (spare part, requisition no.) · for bosun → Bosco · command from Bridge → Completed (not a fault) · cannot be done on board → Technical stop · other → Created. The cabin numbers are placed on the plan.': 'La colonne COMMENTS donne le statut : done → Terminé · no spare / waiting for spare → En attente (pièce, n° de réquisition) · for bosun → Bosco · command from Bridge → Terminé (pas une panne) · impossible à bord → Arrêt technique · autre → Créé. Les numéros de cabine sont placés sur le plan.',
  'Tabs without a DATE / WORKING LIST header, ignored:': 'Onglets sans en-tête DATE / WORKING LIST, ignorés :',
  'Place': 'Lieu',
  'Tab': 'Onglet',
  'Imported from': 'Importé de',
  'line': 'ligne',
  'Other open jobs in the same cabin:': 'Autres jobs ouverts dans la même cabine :',
  '🏗 Technical stop / contractor': '🏗 Arrêt technique / intervention ext.',
  'Technical stop / contractor': 'Arrêt technique / intervention ext.',
  'Technical stop': 'Arrêt technique',
  'Outside contractor': 'Intervention extérieure',
  'Technical stop / shipyard': 'Arrêt technique / chantier',
  'Needs an outside contractor': 'Nécessite une intervention extérieure',
  '🏗 Technical stop / shipyard': '🏗 Arrêt technique / chantier',
  '👷 Needs an outside contractor': '👷 Nécessite une intervention extérieure',
  '🏗 Technical stop': '🏗 Arrêt technique',
  '👷 Outside contractor': '👷 Intervention extérieure',
  'Technical stop / outside contractor': 'Arrêt technique / intervention extérieure',
  '🏗 Technical stop / outside contractor': '🏗 Arrêt technique / intervention extérieure',
  'Jobs that cannot be done by the crew at sea: list to prepare the technical stop or to send to the office.': "Jobs que l'équipage ne peut pas faire en mer : liste pour préparer l'arrêt technique ou à envoyer au bureau.",
  'The job stays open, is listed apart (Jobs › Technical stop / contractor, reports) and is never counted as overdue.': "Le job reste ouvert, est listé à part (Jobs › Arrêt technique / intervention ext., rapports) et n'est jamais compté en retard.",
  'Kept open, never counted as overdue.': 'Reste ouvert, jamais compté en retard.',
  '✔ Done on board': '✔ Fait à bord',
  'Done on board?': 'Fait à bord ?',
  '✔ On board': '✔ À bord',
  'Company, port, planned date…': 'Société, port, date prévue…',
  'Company, port, planned date, quotation, what must be prepared…': "Société, port, date prévue, devis, ce qu'il faut préparer…",
  'To be done on board': 'À faire à bord',
  'Needs': 'Besoin',
  'All cruises': 'Toutes les croisières',
  'Sort': 'Trier',
  'Cabins': 'Cabines',
  'No cabin': 'Sans cabine',
  '🚪 Cabine': '🚪 Cabine',
  '🔗 Link a job': '🔗 Lier un job',
  '🔗 Linked jobs': '🔗 Jobs liés',
  'Linked jobs': 'Jobs liés',
  '🔗 Link': '🔗 Lier',
  'Jobs linked': 'Jobs liés',
  'Unlink these two jobs?': 'Délier ces deux jobs ?',
  'Link a job to': 'Lier un job à',
  'Search: number, title, cabin…': 'Rechercher : numéro, titre, cabine…',
  'Type a job number, a word or a cabin number.': 'Tapez un numéro de job, un mot ou un numéro de cabine.',
  'No job found.': 'Aucun job trouvé.',
  'Other cabins concerned': 'Autres cabines concernées',
  '(optional — same problem in several cabins)': '(facultatif — même problème dans plusieurs cabines)',
  'cabins': 'cabines',
  'Cabin not found on the plan:': 'Cabine absente du plan :',
  'Save anyway?': 'Enregistrer quand même ?',
  'technical stop / contractor': 'arrêt technique / intervention ext.',
  'Excel: same layout as the former Maintenance Report (one tab per trade), with the status, the completion date and the number of days.': "Excel : même présentation que l'ancien Maintenance Report (un onglet par métier), avec le statut, la date de fin et le nombre de jours.",
  'No job.': 'Aucun job.',
  'No e-mail address:': "Pas d'adresse e-mail :",
  'Recipients:': 'Destinataires :',
  '✉ Morning report by e-mail': '✉ Rapport du matin par e-mail',
  'Every morning the relay sends: to the managers, the dashboard (new jobs of the last 24 h, urgent and overdue jobs, spare parts waited for, technical stop); to each technician, their work list of the day. No device needs to be switched on.': "Chaque matin le relais envoie : aux managers, le tableau de bord (nouveaux jobs des dernières 24 h, urgents et en retard, pièces attendues, arrêt technique) ; à chaque technicien, sa liste de travail du jour. Aucun appareil n'a besoin d'être allumé.",
  'Send the morning report': 'Envoyer le rapport du matin',
  'Time (ship time)': 'Heure (heure du bord)',
  'Time zone': 'Fuseau horaire',
  'Other addresses (office, superintendent…)': 'Autres adresses (bureau, superintendant…)',
  '✉ Send me a test now': "✉ M'envoyer un test maintenant",
  'Saved — sent to the relay at the next sync': 'Enregistré — envoyé au relais à la prochaine synchro',
  'Only the Staff Captain, the Chief Engineer or the Admin can change these settings.': "Seuls le Second Capitaine, le Chef mécanicien ou l'Admin peuvent modifier ces réglages.",
  'Automatic sending installed on the relay.': 'Envoi automatique installé sur le relais.',
  'Last report:': 'Dernier rapport :',
  'Automatic sending not installed yet: in the relay editor, run « installerRapportMatin » once.': "Envoi automatique pas encore installé : dans l'éditeur du relais, lancez une fois « installerRapportMatin ».",
  'The relay must be updated (version 2.4.0) to send e-mails.': 'Le relais doit être mis à jour (version 2.4.0) pour envoyer des e-mails.',
  'Add your e-mail address to your profile first (Crew & PINs).': "Ajoutez d'abord votre adresse e-mail à votre profil (Équipage & PIN).",
  'Demo: no relay, no e-mail.': "Démo : pas de relais, pas d'e-mail.",
  'Test report sent to': 'Rapport de test envoyé à',
  'Invalid address:': 'Adresse invalide :',
  'Unknown time zone:': 'Fuseau horaire inconnu :',
  'Departure *': 'Départ *',
  'Return *': 'Retour *',
  'Code': 'Code',
  'Name / itinerary': 'Nom / itinéraire',
  'Embarkation port': "Port d'embarquement",
  'Disembarkation port': 'Port de débarquement',
  'Notes': 'Notes',
  'Give the departure and return dates.': 'Indiquez les dates de départ et de retour.',
  'The return is before the departure.': 'Le retour est avant le départ.',
  'Cruise saved': 'Croisière enregistrée',
  'Delete this cruise? The jobs are kept.': 'Supprimer cette croisière ? Les jobs sont conservés.',
  'New cruise': 'Nouvelle croisière',
  'Overlaps cruise': 'Chevauche la croisière',
  'No date found in this file.': 'Aucune date trouvée dans ce fichier.',
  'Choose the departure date column.': 'Choisissez la colonne de la date de départ.',
  'Column': 'Colonne',
  'Departure': 'Départ',
  'Return': 'Retour',
  'Ports': 'Ports',
  'No job reported during this cruise.': 'Aucun job signalé pendant cette croisière.',
  'No line found: the file needs a DATE column and a WORKING LIST (or DESCRIPTION) column.': 'Aucune ligne trouvée : le fichier doit avoir une colonne DATE et une colonne WORKING LIST (ou DESCRIPTION).',
  'Old Excel format (.xls): open the file in Excel and save it as .xlsx.': 'Ancien format Excel (.xls) : ouvrez le fichier dans Excel et enregistrez-le en .xlsx.',
  'Not an Excel file (.xlsx).': "Ce n'est pas un fichier Excel (.xlsx).",
  'Unreadable Excel file.': 'Fichier Excel illisible.',
  'This browser cannot open Excel files: use an up-to-date Chrome or Edge.': 'Ce navigateur ne peut pas ouvrir les fichiers Excel : utilisez Chrome ou Edge à jour.',
  'Jobs reported during': 'Jobs signalés pendant',
  'HZD / PAX reported': 'HZD / PAX signalés',
  'Average time to complete': 'Délai moyen de réalisation',
  'Cabins with several jobs': 'Cabines avec plusieurs jobs',
  'Still open at the end of the cruise': 'Encore ouverts en fin de croisière',
  'Days': 'Jours',
  'Problems': 'Problèmes',
  'Done (Maintenance Report)': 'Fait (Maintenance Report)',
  'Not a fault: command from the Bridge': 'Pas une panne : ordre de la passerelle',
  'Imported from the Maintenance Report': 'Importé du Maintenance Report',
  'STATUS': 'STATUT',
  'COMPLETED': 'TERMINÉ',
  'DAYS': 'JOURS'
};
/* patterns: [regex, French replacement] — tried when there is no exact phrase */
const FR_RULES = [
  [/^Overdue (\d+) d$/, 'En retard de $1 j'], [/^Due in (\d+) d$/, 'Échéance dans $1 j'], [/^(\d+) d$/, '$1 j'], [/^(\d+) d\+$/, '$1 j+'],
  [/^(\d+) job\(s\)$/, '$1 job(s)'], [/^🛎 Guests to inform \((\d+)\)$/, '🛎 Clients à informer ($1)'], [/^(\d+) job\(s\) selected$/, '$1 job(s) sélectionné(s)'], [/^Export \/ send (\d+) job\(s\)$/, 'Exporter / envoyer $1 job(s)'], [/^Selected jobs \((\d+)\)$/, 'Jobs sélectionnés ($1)'], [/^(\d+) overdue job\(s\) →$/, '$1 job(s) en retard →'], [/^(\d+) job\(s\) without person in charge →$/, '$1 job(s) sans responsable →'], [/^(\d+) photo\(s\) added$/, '$1 photo(s) ajoutée(s)'],
  [/^Good night, (.+)$/, 'Bonne nuit, $1'], [/^Good (night|morning|afternoon|evening)$/, (a, mm) => ({ night: 'Bonne nuit', morning: 'Bonjour', afternoon: 'Bon après-midi', evening: 'Bonsoir' })[mm[1]]], [/^Good morning, (.+)$/, 'Bonjour, $1'], [/^Good afternoon, (.+)$/, 'Bon après-midi, $1'], [/^Good evening, (.+)$/, 'Bonsoir, $1'],
  [/^All \((\d+)\) →$/, 'Tout ($1) →'], [/^(\d+) picture\(s\) in the attached document\)$/, '$1 image(s) dans le document joint)'],
  [/^Too many wrong PINs on this device\. Wait (\d+) s\.$/, 'Trop d\'erreurs de PIN sur cet appareil. Attendez $1 s.'],
  [/^Too many wrong PINs\. Try again in (\d+) min\.$/, 'Trop d\'erreurs de PIN. Réessayez dans $1 min.'],
  [/^Wrong PIN — profile locked\.$/, 'PIN incorrect — profil bloqué.'], [/^Wrong PIN — wait 15 min\.$/, 'PIN incorrect — attendez 15 min.'],
  [/^Synchronised \(revision (\d+)\)$/, 'Synchronisé (révision $1)'], [/^Unexpected answer from the relay \(HTTP (\d+)\)\.$/, 'Réponse inattendue du relais (HTTP $1).'],
  [/^PIN set for (.+)\. Tell them in person\.$/, 'PIN défini pour $1. Communiquez-le en main propre.'], [/^PIN set for (.+)$/, 'PIN défini pour $1'], [/^PIN changed$/, 'PIN modifié'],
  [/^Profile created\. Set the PIN of (.+) now\?$/, 'Profil créé. Définir le PIN de $1 maintenant ?'],
  [/^Import (\d+) LCC Staff fiche\(s\) as jobs \(with photos and history\)\?$/, 'Importer $1 fiche(s) LCC Staff en jobs (avec photos et historique) ?'], [/^(\d+) fiche\(s\) imported$/, '$1 fiche(s) importée(s)'],
  [/^Job (\S+) created$/, 'Job $1 créé'], [/^No (.+) profile yet\.$/, 'Aucun profil $1.'],
  [/^No technician selected: every (.*) sees the job as theirs\.$/, 'Aucun technicien choisi : chaque $1 voit le job comme le sien.'],
  [/^A new version of (.+) is available\.$/, 'Une nouvelle version de $1 est disponible.'], [/^(.+) is up to date \(v(.+)\)\.$/, '$1 est à jour (v$2).'],
  [/^Last sync: (.+)$/, 'Dernière synchro : $1'], [/^created (.+) by (.+)$/, 'créé le $1 par $2'], [/^created (.+)$/, 'créé le $1'],
  [/^Expected: (.+)$/, 'Prévu : $1'], [/^expected (.+)$/, 'prévu le $1'], [/^Due (.+)$/, 'Échéance $1'], [/^due (.+)$/, 'échéance $1'],
  [/^Seen by (.+)$/, 'Vu par $1'], [/^Any (.+)$/, m => 'Tout ' + I18n.tr(m)], [/^Part: (.+)$/, 'Pièce : $1'], [/^supplier (.+)$/, 'fournisseur $1'], [/^order (.+)$/, 'commande $1'],
  [/^Issued by (.+)$/, 'Établi par $1'], [/^Unreadable photo: (.+)$/, 'Photo illisible : $1'], [/^Sync: (.+)$/, s => 'Synchro : ' + I18n.tr(s)], [/^Error: (.+)$/, 'Erreur : $1'], [/^Dictation: (.+)$/, 'Dictée : $1'],
  [/^Outside listed spaces$/, 'Hors local répertorié'], [/^Ship plan installed: (.+)$/, 'Plan installé : $1'], [/^(\d+) decks, (\d+) spaces \((.*)\)$/, '$1 ponts, $2 locaux ($3)'],
  [/^Deck (\d+)$/, 'Pont $1'], [/^(.+) — (\d+) active job\(s\)\. Tap a pin or a space\.$/, (a, mm) => I18n.core(mm[1]) + ' — ' + mm[2] + ' job(s) actif(s). Touchez une épingle ou un local.'], [/^(.+) — (\d+) job\(s\) shown\. Tap a pin or a space\.$/, (a, mm) => I18n.core(mm[1]) + ' — ' + mm[2] + ' job(s) affiché(s). Touchez une épingle ou un local.'], [/^(\d+) job\(s\) on the plan$/, '$1 job(s) sur le plan'],
  [/^Tap the plan where the problem is\. (.+)\.$/, (m) => 'Touchez le plan à l\'endroit du problème. ' + I18n.tr(m) + '.'],
  [/^“(.+)” \(Chrome\), then install the app \(⋮ › Install \/ Add to home screen\)\.$/, '« $1 » (Chrome), puis installez l\'application (⋮ › Installer / Ajouter à l\'écran d\'accueil).'],
  [/^Next cruises \((\d+)\)$/, 'Prochaines croisières ($1)'], [/^Past cruises \((\d+)\)$/, 'Croisières passées ($1)'], [/^(\d+) cruise\(s\) imported$/, '$1 croisière(s) importée(s)'], [/^(\d+) job\(s\) created$/, '$1 job(s) créé(s)'], [/^(\d+) job\(s\) completed$/, '$1 job(s) terminé(s)'], [/^⇪ Import (\d+) line\(s\)$/, '⇪ Importer $1 ligne(s)'], [/^\(from (.+)\)$/, (a, m) => '(de ' + I18n.tr(m[1]) + ')'], [/^day (\d+)\/(\d+)$/, 'jour $1/$2'], [/^(\d+) open$/, '$1 ouvert(s)'], [/^🖨 Cruise report (.+)$/, '🖨 Rapport de croisière $1'], [/^⬇ Maintenance Report \(Excel\) (.+)$/, '⬇ Maintenance Report (Excel) $1'], [/^Cruise report (.+)$/, 'Rapport de croisière $1'], [/^Cruise report — (.+)$/, 'Rapport de croisière — $1'], [/^🏗 Technical stop \/ outside contractor \((\d+)\)$/, '🏗 Arrêt technique / intervention extérieure ($1)'], [/^🏗 Technical stop \((\d+)\)$/, '🏗 Arrêt technique ($1)'], [/^👷 Outside contractor \((\d+)\)$/, '👷 Intervention extérieure ($1)'], [/^Both \((\d+)\)$/, 'Les deux ($1)'], [/^🔗 Linked jobs \((\d+)\)$/, '🔗 Jobs liés ($1)'], [/^Linked to (.+)$/, 'Lié à $1'], [/^Unlinked from (.+)$/, 'Délié de $1'], [/^This device: (.+) — change it when the ship changes time\.$/, 'Cet appareil : $1 — à changer quand le navire change d\'heure.'], [/^Managers \((\d+)\): dashboard$/, 'Managers ($1) : tableau de bord'], [/^Technicians \((\d+)\): their work list$/, 'Techniciens ($1) : leur liste de travail'], [/^Imported from (.+) — (.+), line (\d+)$/, 'Importé de $1 — $2, ligne $3'], [/^Cruise (CC\d+)$/, 'Croisière $1'], [/^To be done on board \((.+) removed\)$/, (a, m) => 'À faire à bord (' + I18n.tr(m[1]) + ' retiré)'], [/^Person in charge: (.+) → (.+)$/, 'Responsable : $1 → $2'],
  [/^Imported from LCC Staff \((.+)\)$/, 'Importé de LCC Staff ($1)'], [/^Instructions: (.+)$/, 'Consignes : $1']
];
/* prefixes of composed texts ("Changed: …", "Edit J26-001") */
const FR_PREFIX = [['Changed: ', 'Modifié : '], ['Parts used: ', 'Pièces utilisées : '], ['Work list — ', 'Liste de travail — '], ['Jobs — ', 'Jobs — '], ['Profile — ', 'Profil — '], ['Edit ', 'Modifier '], ['Assign ', 'Attribuer '], ['Complete ', 'Terminer '], ['Comment — ', 'Commentaire — '], ['Export / send ', 'Exporter / envoyer '], ['⏸ Put on hold — ', '⏸ En attente — '], ['Maintenance report ', 'Rapport de maintenance '], ['🛠 New job: ', '🛠 Nouveau job : '], ['priority ', 'priorité '], ['person in charge → ', 'responsable → '], ['technicians → ', 'techniciens → '], ['due date ', 'échéance '], ['Work done', 'Travail effectué']];

const I18n = {
  lang: 'en',
  init() { this.lang = Settings.get('lang', (navigator.language || '').startsWith('fr') ? 'fr' : 'en'); document.documentElement.lang = this.lang; },
  locale() { return this.lang === 'fr' ? 'fr-FR' : 'en-GB'; },
  missed: new Set(), made: new Set(),
  tr(s, strict) {
    if (this.lang !== 'fr' || !s || !/[A-Za-z]/.test(s)) return s;
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    if (this.made.has(m[2])) return s;
    const t = this.core(m[2], strict ? 9 : 0);
    if (t === m[2]) { this.missed.add(t); return s; }
    this.made.add(t);
    return m[1] + t + m[3];
  },
  /* strict (depth 9): exact phrases and patterns only — for documents, where crew text sits next to labels */
  core(c, depth = 0) {
    if (FR[c] != null) return FR[c];
    for (const [re, rep] of FR_RULES) {
      const mm = re.exec(c);
      if (mm) return typeof rep === 'function' ? rep(mm[1], mm) : c.replace(re, rep);
    }
    if (depth > 3) return c;
    const cnt = /^(.+) \((\d+)\)$/.exec(c);
    if (cnt) { const t = this.core(cnt[1], depth + 1); if (t !== cnt[1]) return t + ' (' + cnt[2] + ')'; }
    const ico = /^([^A-Za-z("“«]+)([A-Za-z(“«].*)$/s.exec(c);
    if (ico) { const t = this.core(ico[2], depth + 1); if (t !== ico[2]) return ico[1] + t; }
    if (c.includes('\n')) return c.split('\n').map(l => this.core(l, depth + 1)).join('\n');
    for (const [a, b] of FR_PREFIX) if (c.startsWith(a) && c.length > a.length) return b + this.core(c.slice(a.length), depth + 1);
    for (const sep of [' → ', ' · ', ' — ', ', ']) if (c.includes(sep)) return c.split(sep).map(p => this.core(p, depth + 1)).join(sep);
    if (c.endsWith(' *') && FR[c.slice(0, -2)]) return FR[c.slice(0, -2)] + ' *';
    return c;
  },
  /* translate a DOM subtree (text + placeholder / title / aria-label) */
  apply(root) {
    if (this.lang !== 'fr' || !root) return;
    if (root.nodeType === 3) { this.text(root); return; }
    if (root.nodeType !== 1) return;
    if (root.closest && root.closest('[translate=no],script,style,textarea')) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => n.nodeType === 1 && (n.getAttribute('translate') === 'no' || /^(SCRIPT|STYLE|TEXTAREA)$/.test(n.tagName)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    let n = root;
    do {
      if (n.nodeType === 3) this.text(n);
      else ['placeholder', 'title', 'aria-label', 'alt'].forEach(a => { const v = n.getAttribute(a); if (v) { const t = this.tr(v); if (t !== v) n.setAttribute(a, t); } });
    } while ((n = w.nextNode()));
  },
  text(n) {
    const p = n.parentNode;
    if (p && p.closest && p.closest('[translate=no],textarea')) return;
    const v = n.nodeValue, t = this.tr(v);
    if (t !== v) n.nodeValue = t;
  },
  start() {
    this.init();
    this.obs = new MutationObserver(list => {
      if (this.lang !== 'fr') return;
      for (const r of list) {
        if (r.type === 'characterData') this.text(r.target);
        else if (r.type === 'attributes') this.apply(r.target);
        else r.addedNodes.forEach(n => this.apply(n));
      }
    });
    this.obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });
    this.apply(document.body);
  },
  set(l) {
    this.lang = l; Settings.set('lang', l); document.documentElement.lang = l;
  },
  /* documents (PDF, Word, e-mail): every text of the blocks */
  doc(d) {
    if (this.lang !== 'fr') return d;
    const T = s => typeof s === 'string' ? this.tr(s) : s;
    const S = s => typeof s === 'string' ? this.tr(s, true) : s;
    const RAW = ['Location', 'Passenger', 'Reported by', 'Parts used', 'Spare part', 'Details'];
    return Object.assign({}, d, { title: d.rawTitle ? d.title : T(d.title), subtitle: T(d.subtitle), blocks: d.blocks.map(b => Object.assign({}, b, {
      text: b.t === 'title' || (b.t === 'p' && !b.sys) ? b.text : b.t === 'h' && b.level === 2 ? S(b.text) : T(b.text), sub: T(b.sub), head: b.head && b.head.map(T),
      rows: b.rows && b.rows.map(r => b.t === 'kv' ? [T(r[0]), RAW.includes(r[0]) ? S(r[1]) : T(r[1])] : r.map((c, i) => (b.raw || []).includes(i) ? c : T(c))),
      items: b.t === 'list' ? b.items.map(T) : b.items
    })) });
  }
};
