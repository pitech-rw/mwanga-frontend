import type { GuideRecipeId, GuideRecipeText } from "../../lib/user-guide";

/** Textes d'écran du guide d'utilisation. Les recettes sont dans `guideRecipesFr` ci-dessous. */
export const guideFr = {
  "guide.lead":
    "Des guides pas à pas pour le travail de tous les jours. Vous voyez les guides des tâches que votre compte permet.",
  "guide.searchLabel": "Rechercher dans le guide",
  "guide.searchPlaceholder": "Rechercher, ex. vente, batterie, rechargement",
  "guide.clearSearch": "Effacer la recherche",
  "guide.countOne": "1 guide",
  "guide.countMany": "{count} guides",
  "guide.noMatch": "Aucun guide ne correspond à « {q} ».",
  "guide.empty": "Il n'y a pas encore de guide pour votre compte. Demandez à votre administrateur ce que vous pouvez faire ici.",
  "guide.missingButton":
    "Un bouton cité dans un guide manque sur votre écran ? Votre rôle ne permet peut-être pas cette action. Demandez à votre administrateur.",
  "guide.menu": "Menu",
  "guide.before": "Avant de commencer",
  "guide.steps": "Étapes",
  "guide.result": "Résultat",
  "guide.tips": "Bon à savoir",
  "guide.related": "Voir aussi",
  "guide.open": "Ouvrir {screen}",
  "guide.topics.people": "Personnes et comptes",
  "guide.topics.stock": "Stock et réseau",
  "guide.topics.sales": "Ventes de motos",
  "guide.topics.agents": "Agents et flottant",
  "guide.topics.agentWork": "Votre travail d'agent",
  "guide.topics.reports": "Rapports et support",
  "guide.topics.compliance": "Incidents et infractions",
  "guide.topics.fleet": "Votre flotte",
} as const;

export const guideRecipesFr = {
  "create-user": {
    title: "Créer un compte utilisateur",
    summary: "Donner à quelqu'un un accès à l'application web ou mobile.",
    steps: [
      "Cliquez sur **Ajouter un utilisateur**.",
      "Choisissez le **type** de compte, puis saisissez le nom d'utilisateur, le prénom, le nom, l'e-mail et un mot de passe d'au moins 8 caractères. Ajoutez le téléphone si vous l'avez.",
      "Pour un opérateur d'échange, choisissez sa station dans l'onglet **Station**.",
      "Cliquez sur **Créer l'utilisateur**.",
    ],
    result: "La personne peut se connecter avec son nom d'utilisateur ou son e-mail et le mot de passe.",
    tips: [
      "Un compte propriétaire, conducteur ou agent n'est qu'un accès. Enregistrez aussi la personne (voir les liens ci-dessous).",
      "Les responsables des ventes ne peuvent créer que des comptes propriétaire et conducteur.",
    ],
  },
  "register-rider": {
    title: "Enregistrer un conducteur",
    summary: "Lier un conducteur à son propriétaire de flotte et ouvrir son portefeuille.",
    before: [
      "Le conducteur a un compte utilisateur de type conducteur. Si vous ne pouvez pas créer de comptes, demandez au bureau.",
      "Son propriétaire de flotte est enregistré.",
    ],
    steps: [
      "Cliquez sur **Enregistrer un conducteur**.",
      "Dans l'onglet **Affectation**, trouvez le compte du conducteur sous **Rechercher un conducteur**, puis choisissez son propriétaire sous **Rechercher un propriétaire**.",
      "Dans l'onglet **Profil**, complétez le téléphone, la pièce d'identité, l'adresse ou la photo manquants. Ce qui figure déjà sur le compte est prérempli.",
      "Cliquez sur **Enregistrer le conducteur**.",
    ],
    result: "Le conducteur est lié au propriétaire et a un portefeuille au solde de 0.",
    tips: [
      "Le conducteur possède sa moto ? Ne l'enregistrez pas ici. Enregistrez-le comme propriétaire et cochez **Conduit aussi sa moto**.",
    ],
  },
  "register-owner": {
    title: "Enregistrer un propriétaire de flotte",
    summary: "Créer le propriétaire et son portefeuille de flotte.",
    before: [
      "Le propriétaire a un compte utilisateur de type propriétaire. Si vous ne pouvez pas créer de comptes, demandez au bureau.",
    ],
    steps: [
      "Cliquez sur **Enregistrer un propriétaire**.",
      "Dans l'onglet **Détails propriétaire**, trouvez son compte sous **Rechercher un compte**.",
      "Cochez **Conduit aussi sa moto** si le propriétaire conduit l'une de ses motos.",
      "Complétez l'onglet **Profil**.",
      "Laissez **Enregistrer les motos de flotte pour ce propriétaire** désactivé, sauf si vous saisissez des motos qu'il possède déjà. Si vous l'activez, indiquez pour chaque moto un numéro de châssis et un modèle.",
      "Cliquez sur **Créer le propriétaire**.",
    ],
    result: "Le propriétaire et son portefeuille de flotte (solde 0) sont créés.",
    tips: ["Les motos achetées à l'entreprise arrivent chez le propriétaire par une vente, pas par ce formulaire."],
  },
  "deactivate-user": {
    title: "Désactiver un utilisateur",
    summary: "Empêcher quelqu'un de se connecter, par exemple quand il part.",
    steps: ["Trouvez l'utilisateur dans la liste.", "Ouvrez le menu de la ligne et choisissez **Désactiver**.", "Confirmez."],
    result:
      "La personne ne peut plus se connecter. Son mot de passe est supprimé et sa station retirée. Le compte reste dans la liste comme inactif.",
    tips: ["Vous ne pouvez pas vous désactiver vous-même, et seul un administrateur peut désactiver un autre administrateur."],
  },
  "reactivate-user": {
    title: "Réactiver un utilisateur",
    summary: "Permettre à une personne désactivée de se reconnecter.",
    steps: [
      "Trouvez l'utilisateur inactif dans la liste.",
      "Ouvrez le menu de la ligne et choisissez **Modifier**.",
      "Sous **Connexion**, choisissez **Autoriser la connexion (réactiver le compte)**.",
      "Saisissez un nouveau mot de passe.",
      "Cliquez sur **Enregistrer**.",
    ],
    result: "La personne se connecte avec le nouveau mot de passe. Donnez-le-lui en personne ou par téléphone.",
  },
  "block-card": {
    title: "Bloquer une carte NFC perdue ou volée",
    summary: "Empêcher une carte de fonctionner aux échanges.",
    steps: ["Trouvez la carte par son numéro de série.", "Ouvrez le menu de la ligne et choisissez **Bloquer**."],
    result: "La carte est refusée aux échanges jusqu'à ce qu'elle soit débloquée.",
    tips: [
      "Carte retrouvée ? Choisissez **Débloquer**.",
      "Pour passer une carte à un autre conducteur, utilisez **Réaffecter**. Pour la détacher de son conducteur, **Dissocier le conducteur**.",
      "Les nouvelles cartes s'émettent depuis l'application mobile, pas sur le web.",
    ],
  },
  "add-warehouse": {
    title: "Ajouter un entrepôt",
    summary: "Créer un lieu de stockage pour les motos et les batteries.",
    steps: [
      "Cliquez sur **Ajouter un entrepôt**.",
      "Saisissez le nom. Ajoutez l'adresse, le téléphone, des notes et la position si vous les avez.",
      "Cliquez sur **Créer l'entrepôt**.",
    ],
    result: "L'entrepôt est créé avec un code automatique et peut recevoir du stock.",
    tips: [
      "Un entrepôt inactif ne peut pas recevoir de stock.",
      "Un entrepôt ne peut être supprimé que s'il est vide. Transférez d'abord son stock.",
    ],
  },
  "add-station": {
    title: "Ajouter une station d'échange",
    summary: "Mettre un nouveau point d'échange sur le réseau.",
    steps: [
      "Cliquez sur **Ajouter une station**.",
      "Dans l'onglet **Détails station**, saisissez le nom. Ajoutez l'adresse, la capacité de charge, le modèle et une photo si vous les avez.",
      "Dans l'onglet **Emplacement**, indiquez la position de la station.",
      "Si vous le souhaitez, choisissez dans l'onglet **Affecter échangeur** l'opérateur d'échange qui y travaille.",
      "Cliquez sur **Créer la station**.",
    ],
    result: "La station est créée avec un code automatique.",
    tips: [
      "Un opérateur d'échange travaille dans une seule station. S'il travaille déjà ailleurs, confirmez le changement dans l'onglet **Affecter échangeur**.",
    ],
  },
  "receive-bike": {
    title: "Ajouter une moto au stock",
    summary: "Les motos entrent dans le système en étant réceptionnées dans un entrepôt.",
    before: ["Un entrepôt existe."],
    steps: [
      "Cliquez sur **Réception entrepôt**.",
      "Choisissez **Moto** comme **Type d'actif**, puis l'entrepôt.",
      "Saisissez le numéro de châssis et le modèle, et l'immatriculation si elle existe. Ajoutez une photo et des notes si vous le souhaitez.",
      "Gardez la moto en entrepôt : choisissez **Garder en entrepôt**.",
      "Cliquez sur **Réceptionner**.",
    ],
    result: "La moto est en stock et peut être vendue.",
    tips: [
      "Les motos ne se créent pas sur l'écran Motos.",
      "N'envoyez pas une moto du stock à un propriétaire depuis ce formulaire. Une moto ne va à un propriétaire que par une vente.",
    ],
  },
  "receive-battery": {
    title: "Ajouter une batterie et la placer",
    summary: "Réceptionner un pack en entrepôt, puis l'y garder ou l'envoyer à une station ou sur une moto.",
    before: ["Un entrepôt existe."],
    steps: [
      "Cliquez sur **Réception entrepôt**.",
      "Choisissez **Batterie** comme **Type d'actif**, puis l'entrepôt.",
      "Saisissez le numéro de série et le modèle. Ajoutez le fabricant, la capacité et l'état de charge si vous les connaissez.",
      "Choisissez où va le pack : **Garder en entrepôt**, une **Station**, ou une **Moto de flotte** qui n'a pas encore de pack. Pour une station, choisissez-la dans l'onglet **Rattacher à**.",
      "Cliquez sur **Réceptionner**.",
    ],
    result: "Le pack est en stock, ou à la station ou sur la moto choisie.",
    tips: [
      "Un pack en charge doit aller à une station, et un pack en service doit être sur une moto. Les packs défectueux, en maintenance ou retirés restent en entrepôt.",
      "Plus tard, utilisez **Attacher à la station** ou **Attacher à la moto** dans la liste Batteries, ou **Sortir vers station** dans la liste Inventaire.",
    ],
  },
  "sell-bike": {
    title: "Vendre une moto à un propriétaire",
    summary: "Enregistrer la vente et réserver la moto pour l'acheteur.",
    before: ["L'acheteur est un propriétaire de flotte enregistré.", "La moto est en stock dans un entrepôt."],
    steps: [
      "Cliquez sur **Nouvelle vente**.",
      "Sous **Acheteur (propriétaire)**, choisissez le propriétaire.",
      "Sous **Moto du stock**, choisissez la moto. Seules les motos non réservées apparaissent.",
      "Choisissez le **Plan de paiement** : paiement intégral ou par échéances.",
      "Saisissez le **Prix catalogue** et une éventuelle **Remise**. Le total s'affiche.",
      "Pour des échéances, saisissez l'**Acompte (payé avant la remise)**, le **Montant de l'échéance**, le **Nombre d'échéances**, la **Fréquence** et la date de **Première échéance**. Le formulaire affiche l'échéancier et vous avertit s'il ne couvre pas le solde.",
      "Sous **Qui la conduira**, choisissez **Décider à la remise**, ou laissez l'acheteur la conduire lui-même (il lui faut un compte de connexion).",
      "Ajoutez la **Garantie (mois)** et des notes si besoin, puis cliquez sur **Enregistrer la vente**.",
    ],
    result: "La vente est enregistrée avec son propre numéro et la moto est réservée. Elle ne quitte le stock qu'à la remise.",
  },
  "record-payment": {
    title: "Enregistrer un paiement sur une vente",
    summary: "Ajouter un acompte ou une échéance payés par l'acheteur.",
    steps: [
      "Trouvez la vente dans la liste.",
      "Ouvrez le menu de la ligne et choisissez **Enregistrer un paiement**.",
      "Saisissez le **Montant** et choisissez le **Moyen**.",
      "Saisissez la **Référence**. Pour les espèces, le numéro de reçu est obligatoire.",
      "Cliquez sur **Enregistrer le paiement**.",
    ],
    result: "La vente affiche le nouveau montant payé et le solde restant.",
    tips: ["Un paiement depuis le portefeuille de flotte du propriétaire est pris sur ce portefeuille. Les agents le rechargent."],
  },
  "hand-over": {
    title: "Remettre une moto vendue",
    summary: "Donner la moto à l'acheteur, avec une batterie du stock.",
    before: ["L'acompte, ou le prix total, est payé. Sinon la vente indique combien il manque."],
    steps: [
      "Trouvez la vente dans la liste.",
      "Ouvrez le menu de la ligne et choisissez **Remettre**.",
      "Sous **Batterie du stock**, choisissez une batterie. Elle reste un actif de l'entreprise et s'échange en station.",
      "Sous **Conducteur**, choisissez qui la conduit, ou laissez **Pas encore de conducteur**.",
      "Cliquez sur **Remettre la moto**.",
    ],
    result: "La moto quitte le stock et rejoint la flotte du propriétaire.",
    tips: ["**Remettre** n'apparaît dans le menu qu'une fois le montant nécessaire payé."],
  },
  "cancel-sale": {
    title: "Annuler une vente",
    summary: "Arrêter une vente avant la remise et remettre la moto en stock.",
    steps: [
      "Trouvez la vente dans la liste. Seule une vente pas encore remise peut être annulée.",
      "Ouvrez le menu de la ligne et choisissez **Annuler la vente**.",
      "Saisissez le **Motif**.",
      "Si des paiements ont été reçus, cochez **Rembourser … à la source** pour les rendre.",
      "Cliquez sur **Annuler la vente**.",
    ],
    result: "La vente est annulée et la moto redevient disponible en stock. Cette action est irréversible.",
  },
  "register-agent": {
    title: "Enregistrer un agent",
    summary: "Faire d'un compte utilisateur un agent terrain avec un portefeuille de flottant.",
    before: ["L'agent a un compte utilisateur de type agent."],
    steps: [
      "Cliquez sur **Enregistrer un agent**.",
      "Dans l'onglet **Compte**, trouvez le compte de l'agent.",
      "Dans l'onglet **Profil**, saisissez le téléphone et la pièce d'identité.",
      "Cliquez sur **Créer l'agent**.",
    ],
    result: "L'agent et son portefeuille de flottant sont créés. Le flottant démarre à 0.",
  },
  "fund-agent-float": {
    title: "Alimenter le flottant d'un agent",
    summary: "Ajouter du flottant une fois que l'agent a payé l'entreprise.",
    before: ["Le paiement de l'agent est bien arrivé sur un compte de l'entreprise. Vérifiez-le avant de continuer."],
    steps: [
      "Trouvez l'agent dans la liste.",
      "Ouvrez le menu de la ligne et choisissez **Ajouter du flottant**. (Vous pouvez aussi utiliser **Recharger** sur le portefeuille de l'agent, dans Portefeuilles.)",
      "Choisissez le **Compte société** qui a reçu le paiement.",
      "Choisissez le **Moyen de paiement**, puis saisissez la **Référence du paiement**. Pour les espèces, le **Numéro de reçu** ; pour le Mobile Money, le **Numéro utilisé**.",
      "Saisissez le **Montant à ajouter**, et une note si utile.",
      "Cliquez sur **Appliquer le rechargement**.",
    ],
    result: "Le flottant de l'agent augmente et le compte société diminue du même montant.",
    tips: ["Si le compte société n'a pas assez d'argent, il doit d'abord être crédité, dans Comptes société."],
  },
  "agent-top-up": {
    title: "Recharger un conducteur ou un propriétaire",
    summary: "Encaisser des espèces et créditer le portefeuille du client depuis votre flottant.",
    steps: [
      "Saisissez le téléphone ou le nom du client sous **Phone or name** et cliquez sur **Find wallet** (cet écran est en anglais). Vous pouvez aussi passer sa carte NFC dans l'application mobile.",
      "Si plusieurs personnes correspondent, choisissez la bonne. Vérifiez le nom et les derniers chiffres du téléphone.",
      "Saisissez le montant sous **Amount**.",
      "Ajoutez une note si utile, puis cliquez sur **Apply top-up**.",
      "La fenêtre **Top-up complete** affiche le reçu. Imprimez-le pour le client.",
    ],
    result: "Le portefeuille du client est crédité et votre flottant diminue des espèces encaissées.",
    tips: [
      "Encaissez le montant moins la remise affichée, s'il y en a une. Le client reçoit quand même le montant complet.",
      "Votre commission sur les espèces encaissées est ajoutée à votre flottant dès que le rechargement passe. **Mes commissions** affiche votre taux.",
    ],
  },
  "agent-day": {
    title: "Suivre votre journée et réimprimer un reçu",
    summary: "Voir vos rechargements, votre commission et vos reçus.",
    steps: [
      "Ouvrez **Mes transactions** pour voir les rechargements envoyés depuis votre flottant.",
      "Cliquez sur un rechargement pour l'ouvrir. Son reçu s'affiche ; cliquez sur **Imprimer** pour le réimprimer.",
      "Ouvrez **Mes commissions** et choisissez une période pour voir la commission gagnée, vos rechargements et les espèces encaissées.",
    ],
    tips: [
      "Une nouvelle impression est enregistrée comme duplicata.",
      "Sur une imprimante standard, remplacez dans la fenêtre d'impression le format A4 par un petit format, par exemple Index 3x5.",
    ],
  },
  "lookup-transaction": {
    title: "Retrouver une transaction à partir d'un numéro client",
    summary: "Répondre à « qu'est devenu mon paiement ? » à partir d'un seul numéro.",
    steps: [
      "Saisissez dans la zone de recherche le numéro donné par le client : un reçu de rechargement (TU-…), un numéro de vente (SL-…), ou la référence d'un paiement Mobile Money, bancaire ou en espèces.",
      "Cliquez sur **Rechercher**.",
      "Lisez ce à quoi le numéro correspond et le détail en dessous.",
    ],
    result:
      "Pour un rechargement, vous voyez qui a payé, qui a reçu, le solde du portefeuille avant et après, et ce que le client a dépensé depuis. Pour une vente, cliquez sur **Ouvrir la vente** pour y aller.",
    tips: ["La recherche ne fait que lire. Elle ne modifie jamais rien."],
  },
  "swap-revenue": {
    title: "Consulter les revenus des échanges sur une période",
    summary: "Voir les frais d'échange, la TVA et les remboursements, jour par jour.",
    steps: [
      "Choisissez une période : **Aujourd'hui**, **Hier**, **Cette semaine**, **Ce mois**, **Mois dernier** ou **Depuis le début**.",
      "Lisez les totaux en haut : **Frais d'échange nets**, **TVA collectée** et le nombre d'échanges.",
      "Lisez le tableau pour les frais, la TVA, les remboursements et le revenu net de chaque jour.",
    ],
    tips: [
      "Les périodes suivent l'horloge de votre ordinateur. Les semaines commencent le lundi.",
      "Un avertissement sur des échanges dont le paiement ne correspond à aucune écriture de frais doit être transmis à l'équipe technique.",
    ],
  },
  "agent-commissions": {
    title: "Consulter la commission et le flottant des agents",
    summary: "Voir ce que chaque agent a encaissé et gagné, et ouvrir son relevé.",
    steps: [
      "Choisissez une période.",
      "Lisez les totaux : commission versée, rechargements, espèces encaissées et agents ayant rechargé.",
      "Cliquez sur la ligne d'un agent pour ouvrir son relevé.",
    ],
    tips: [
      "Les contrôles du relevé ne s'affichent que pour **Depuis le début**.",
      "Un **Écart** dans les contrôles signifie que les reçus et les comptes ne concordent pas. Transmettez-le à l'équipe technique.",
    ],
  },
  "report-incident": {
    title: "Signaler une batterie défectueuse",
    summary: "Prévenir le bureau qu'un pack de votre station est défectueux ou endommagé.",
    before: [
      "Seul un opérateur d'échange affecté à une station peut signaler un incident.",
      "La batterie est à votre station, n'est pas déjà marquée défectueuse et n'a pas d'incident ouvert.",
    ],
    steps: [
      "Cliquez sur **Signaler un incident batterie**.",
      "Dans l'onglet **Détails incident**, saisissez l'**ID batterie** (visible dans la liste Batteries) et décrivez le problème. Ajoutez une photo.",
      "Si le dommage a été vu pendant un échange, choisissez cet échange dans l'onglet **Échange lié**.",
      "Cliquez sur **Envoyer le signalement**.",
    ],
    result: "Le pack passe en défectueux, il n'est donc plus remis, et le bureau examine votre signalement.",
    tips: [
      "Si le bureau vous pose une question, ouvrez l'incident, écrivez sous **Your reply** et cliquez sur **Send** (cette partie est en anglais).",
    ],
  },
  "review-incident": {
    title: "Examiner un incident batterie",
    summary: "Interroger l'opérateur d'échange, puis confirmer le dommage ou classer le signalement.",
    steps: [
      "Ouvrez l'incident depuis la liste.",
      "Pour poser une question à l'opérateur d'échange, écrivez sous **Ask the swapper** et cliquez sur **Send** (cette partie est en anglais). Attendez sa réponse.",
      "Si le pack est endommagé, cliquez sur **Mark damaged** et confirmez. Le pack retourne à l'entrepôt comme stock défectueux.",
      "Sinon, ajoutez si vous le souhaitez une note de classement et cliquez sur **Dismiss**.",
    ],
    result: "L'incident est clos. Plus personne ne peut y écrire.",
    tips: ["**Mark damaged** est refusé tant que le pack est sur une moto ou a quitté la station. Terminez d'abord l'échange."],
  },
  "log-violation": {
    title: "Enregistrer une infraction",
    summary: "Noter un problème de conformité ou de sécurité concernant une personne.",
    steps: [
      "Cliquez sur **Enregistrer une infraction**.",
      "Saisissez un **ID de suivi** (votre propre référence, utilisée une seule fois), un **Titre**, le **Motif** et la **Date de l'événement**.",
      "Saisissez l'ID utilisateur de la personne qui signale et celui du contrevenant, et l'ID de la station si cela s'est passé dans une station.",
      "Choisissez la **Gravité** et ajoutez une photo si vous en avez une.",
      "Cliquez sur **Créer l'infraction**.",
    ],
    result: "L'infraction est enregistrée comme ouverte.",
    tips: ["Pour le suivi, modifiez l'infraction et changez son statut."],
  },
  "owner-fleet": {
    title: "Voir vos motos et vos conducteurs",
    summary: "Consulter les motos de votre flotte et qui les conduit.",
    steps: [
      "Ouvrez **Motos** pour voir votre flotte. Utilisez la zone de recherche pour trouver une moto.",
      "Ouvrez la ligne d'une moto (**Voir**) pour voir son détail.",
      "Ouvrez **Conducteurs** pour voir les conducteurs de votre flotte.",
    ],
    tips: ["Pour ajouter un conducteur ou changer qui conduit une moto, contactez le bureau."],
  },
  "owner-wallet": {
    title: "Consulter votre portefeuille de flotte",
    summary: "Voir votre solde et comment ajouter de l'argent.",
    steps: ["Ouvrez **Portefeuilles** pour voir votre portefeuille de flotte et son solde."],
    tips: [
      "Pour ajouter de l'argent, payez un agent. Il recharge votre portefeuille et vous remet un reçu. Gardez-le.",
      "Les paiements d'une moto que vous achetez peuvent être pris sur ce portefeuille.",
    ],
  },
  "owner-purchases": {
    title: "Suivre une moto que vous achetez",
    summary: "Voir ce que vous avez payé et ce qui reste dû.",
    steps: [
      "Ouvrez **Ventes** pour voir les motos achetées, avec le total, le montant payé et le solde.",
      "Ouvrez une vente (**Voir**) pour voir les paiements, l'**Échéancier**, la **Prochaine échéance** et ce qui est **En retard**.",
    ],
    tips: ["Les paiements sont enregistrés par l'entreprise. Gardez vos reçus."],
  },
} as const satisfies Record<GuideRecipeId, GuideRecipeText>;
