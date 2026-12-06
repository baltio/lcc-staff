/* Typical problems per trade: one tap in the job form fills the title and the category.
   [category, English, French] — the title is written in the language of the person reporting. */
'use strict';

const PROBLEMS = {
  carpenter: [
    ['pax', 'Cabin door not closing', 'Porte de cabine qui ne ferme pas'],
    ['pax', 'Wardrobe door off its hinges', 'Porte d\'armoire sortie de ses gonds'],
    ['pax', 'Lock / door handle broken', 'Serrure / poignée de porte cassée'],
    ['pax', 'Drawer or shelf broken', 'Tiroir ou étagère cassé(e)'],
    ['pax', 'Furniture coming loose', 'Meuble qui se détache'],
    ['hzd', 'Teak deck damaged — splinter / nail sticking out', 'Pont teck abîmé — écharde / clou qui dépasse'],
    ['hzd', 'Floor or skirting board lifting — trip hazard', 'Parquet ou plinthe qui se soulève — risque de chute'],
    ['hzd', 'Handrail or furniture not secured for sea', 'Main courante ou mobilier non saisi pour la mer'],
    ['hzd', 'Fire door closer faulty', 'Ferme-porte coupe-feu défectueux'],
    ['crew', 'Damage after heavy weather', 'Dégâts après gros temps']
  ],
  electrician: [
    ['pax', 'Light out', 'Lumière hors service'],
    ['hzd', 'Emergency lighting / exit sign off', 'Éclairage de secours / panneau sortie éteint'],
    ['pax', 'Socket or switch not working', 'Prise ou interrupteur hors service'],
    ['crew', 'Breaker tripping repeatedly', 'Disjoncteur qui saute à répétition'],
    ['hzd', 'Burning smell / overheating cable', 'Odeur de brûlé / câble qui chauffe'],
    ['crew', 'Galley equipment without power', 'Équipement de cuisine sans alimentation'],
    ['pax', 'Hair dryer or kettle faulty', 'Sèche-cheveux ou bouilloire défectueux'],
    ['crew', 'Heating cable (defrosting) out of service', 'Câble chauffant (dégivrage) hors service']
  ],
  plumber: [
    ['pax', 'Leak under the washbasin', 'Fuite sous le lavabo'],
    ['pax', 'Leak in the shower', 'Fuite dans la douche'],
    ['pax', 'Toilet blocked / not flushing', 'WC bouché / chasse ne fonctionne pas'],
    ['pax', 'Shower drain slow or blocked', 'Évacuation de douche lente ou bouchée'],
    ['pax', 'No hot water / unstable temperature', 'Pas d\'eau chaude / température instable'],
    ['pax', 'Mixer tap or shower head faulty', 'Mitigeur ou pommeau de douche défectueux'],
    ['pax', 'Bad smell from the drains', 'Mauvaise odeur des évacuations'],
    ['hzd', 'Water on the floor', 'Eau au sol'],
    ['crew', 'Valve leaking / pipe corroded', 'Vanne qui fuit / tuyauterie corrodée']
  ],
  electronician: [
    ['pax', 'TV / entertainment system not working', 'TV / système multimédia hors service'],
    ['pax', 'Key-card reader or electronic lock faulty', 'Lecteur de carte ou serrure électronique défectueux'],
    ['pax', 'Cabin telephone not working', 'Téléphone de cabine hors service'],
    ['hzd', 'Smoke / heat detector faulty or false alarm', 'Détecteur de fumée / chaleur défectueux ou fausse alarme'],
    ['hzd', 'Public-address loudspeaker silent', 'Haut-parleur de diffusion générale muet'],
    ['crew', 'Security camera off', 'Caméra de surveillance éteinte'],
    ['pax', 'Room thermostat / control panel faulty', 'Thermostat / tableau de commande de cabine défectueux'],
    ['hzd', 'Bridge or navigation equipment error', 'Erreur sur un équipement passerelle ou navigation']
  ],
  reefer: [
    ['pax', 'Cabin too hot / too cold — air conditioning', 'Cabine trop chaude / trop froide — climatisation'],
    ['hzd', 'Cold room above set temperature', 'Chambre froide au-dessus de la consigne'],
    ['hzd', 'Freezer iced up / alarm', 'Congélateur pris en glace / en alarme'],
    ['pax', 'Ice machine out of service', 'Machine à glaçons hors service'],
    ['pax', 'Minibar not cooling', 'Minibar qui ne refroidit pas'],
    ['pax', 'Water dripping from the air-conditioning unit', 'Eau qui goutte de la climatisation'],
    ['pax', 'Noisy fan coil', 'Ventilo-convecteur bruyant'],
    ['hzd', 'Refrigerant leak suspected', 'Fuite de fluide frigorigène suspectée']
  ],
  it: [
    ['pax', 'Guest Wi-Fi slow or down', 'Wi-Fi passagers lent ou coupé'],
    ['crew', 'PC or printer not working', 'PC ou imprimante hors service'],
    ['pax', 'Reception / point-of-sale terminal down', 'Poste réception / caisse hors service'],
    ['crew', 'E-mail or satellite link lost', 'Messagerie ou liaison satellite coupée'],
    ['crew', 'Password reset / account locked', 'Réinitialisation mot de passe / compte bloqué'],
    ['pax', 'Display screen or signage off', 'Écran d\'affichage éteint'],
    ['crew', 'Tablet or phone app not syncing', 'Tablette ou appli téléphone qui ne synchronise pas']
  ],
  bosun: [
    ['hzd', 'Mooring line worn / winch faulty', 'Aussière usée / treuil défectueux'],
    ['hzd', 'Gangway or accommodation ladder damaged', 'Coupée ou échelle de coupée endommagée'],
    ['crew', 'Rust or paint damage', 'Rouille ou peinture abîmée'],
    ['hzd', 'Zodiac damaged / outboard or davit faulty', 'Zodiac abîmé / hors-bord ou bossoir défectueux'],
    ['hzd', 'Railing loose or damaged', 'Rambarde desserrée ou endommagée'],
    ['hzd', 'Slippery deck / non-slip coating worn', 'Pont glissant / antidérapant usé'],
    ['pax', 'Awning or deck furniture damaged', 'Taud ou mobilier de pont abîmé']
  ],
  safety: [
    ['hzd', 'Fire extinguisher missing, used or out of date', 'Extincteur manquant, utilisé ou périmé'],
    ['hzd', 'Fire door held open / not closing', 'Porte coupe-feu bloquée ouverte / ne ferme pas'],
    ['hzd', 'Lifejacket missing or damaged', 'Gilet de sauvetage manquant ou abîmé'],
    ['hzd', 'Escape route obstructed', 'Échappée encombrée'],
    ['hzd', 'Muster sign / safety plan missing', 'Signalétique de rassemblement / plan de sécurité manquant'],
    ['crew', 'Personal protective equipment worn out', 'EPI usé'],
    ['crew', 'First-aid kit incomplete', 'Trousse de secours incomplète']
  ],
  security: [
    ['hzd', 'Restricted-area door not locking', 'Porte de zone réglementée qui ne se verrouille pas'],
    ['hzd', 'Security seal or padlock broken', 'Scellé ou cadenas de sûreté cassé'],
    ['crew', 'Security camera / access badge faulty', 'Caméra de sûreté / badge d\'accès défectueux'],
    ['hzd', 'Gangway access control faulty (scanner, turnstile)', 'Contrôle d\'accès de la coupée défectueux (scanner, portique)'],
    ['crew', 'Key safe or locker not closing', 'Armoire à clés ou casier qui ne ferme pas'],
    ['hzd', 'Suspicious item or unattended bag', 'Objet suspect ou bagage abandonné']
  ],
  environment: [
    ['hzd', 'Oil or chemical leak / sheen on the water', 'Fuite d\'huile ou de produit / irisation sur l\'eau'],
    ['crew', 'Waste sorting not respected / garbage room full', 'Tri des déchets non respecté / local poubelles plein'],
    ['hzd', 'Black / grey water discharge incident', 'Incident de rejet eaux noires / grises'],
    ['hzd', 'Waste oil or chemical drum not secured', 'Fût d\'huile usagée ou de produit non saisi'],
    ['crew', 'Garbage compactor or incinerator faulty', 'Compacteur ou incinérateur défectueux'],
    ['crew', 'Spill kit incomplete', 'Kit antipollution incomplet']
  ]
};
function problemsOf(trade) {
  const fr = typeof I18n !== 'undefined' && I18n.lang === 'fr';
  return (PROBLEMS[trade] || []).map(([cat, en, f]) => ({ cat, text: fr ? f : en }));
}
