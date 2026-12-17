export const errorsServerFr = {
  "auth.invalidResetToken": "Lien de réinitialisation invalide ou expiré.",
  "auth.passwordUpdated": "Mot de passe mis à jour. Vous pouvez vous connecter.",
  "auth.passwordResetEmailSent":
    "Si un compte existe pour cet e-mail, nous avons envoyé les instructions.",
  "auth.profileNoFields": "Indiquez au moins un champ à modifier.",
  "auth.profileNoPassword":
    "Ce compte n'a pas de mot de passe. Utilisez la procédure « mot de passe oublié ».",
  "auth.profileCurrentPasswordRequired":
    "Le mot de passe actuel est requis pour en définir un nouveau.",
  "auth.profileCurrentPasswordIncorrect": "Mot de passe actuel incorrect.",
  "auth.profileDuplicateIdentity":
    "Un utilisateur avec cet e-mail, identifiant ou téléphone existe déjà",
  "auth.invalidCredentials": "Identifiants invalides.",
  "auth.roleNotProvisioned":
    "Le rôle « {type} » n'est pas configuré. Exécutez npm run seed:permissions.",

  "users.riderRequiresOwner": "Les conducteurs doivent être rattachés à un propriétaire (ownerId)",
  "users.ownerNotFound": "Propriétaire introuvable (id {ownerId})",
  "users.cannotDeactivateSelf": "Vous ne pouvez pas désactiver votre propre compte",
  "users.duplicateIdentity":
    "Un utilisateur avec cet e-mail, identifiant, téléphone ou NID existe déjà",
  "users.mustBeRider": "Seuls les comptes conducteur peuvent être enregistrés comme conducteurs",
  "users.riderAlreadyRegistered": "Ce conducteur est déjà enregistré",
  "users.cannotChangeOwnType": "Vous ne pouvez pas modifier le type de votre propre compte ; demandez à un autre administrateur ou responsable de bureau",
  "users.adminAccountRequiresAdmin": "Seul un administrateur peut créer, promouvoir, modifier ou désactiver des comptes administrateur",
  "users.customerAccountsOnly": "Un responsable des ventes ne peut créer ou modifier que des comptes propriétaire et conducteur",
  "users.userNotFound": "Utilisateur introuvable (id {userId})",
  "users.swapperStationOnly": "Seuls les comptes échangeur peuvent être affectés à une station",
  "users.stationNotFound": "Station introuvable (id {stationId})",
  "users.inactiveAccount":
    "Le compte utilisateur est désactivé et ne peut pas être affecté (id {userId})",
  "users.reactivationRequiresPassword":
    "Définissez un nouveau mot de passe pour réactiver un compte désactivé",
  "users.inactiveCannotAssignOnCreate":
    "Impossible de créer un compte inactif avec une affectation station ou propriétaire de flotte",
  "users.inactiveMustReactivateFirst":
    "Réactivez le compte (autoriser la connexion) avant de modifier le profil ou les affectations",

  "erasure.alreadyErased": "Ce compte a déjà été effacé",
  "erasure.requestNotFound": "Demande d'effacement introuvable",
  "erasure.requestNotConfirmable": "Cette demande d'effacement ne peut pas être confirmée",
  "erasure.staffRequiresApproval": "Les comptes staff doivent attendre l'approbation d'un administrateur",
  "erasure.confirmPasswordRequired": "Le mot de passe est requis pour confirmer l'effacement",
  "erasure.confirmPasswordIncorrect": "Mot de passe incorrect",
  "erasure.openSwapInProgress": "Terminez ou annulez les échanges en cours avant d'effacer le compte",
  "erasure.walletBalanceRemaining": "Le solde doit être nul ou vous devez accepter la perte du solde",
  "erasure.forfeitureRequired": "Acceptez la perte du solde pour continuer",
  "erasure.cannotApproveOwnErasure": "Vous ne pouvez pas approuver votre propre demande",
  "erasure.adminFourEyesRequired": "L'effacement d'un administrateur requiert un autre administrateur",
  "erasure.activeRequestExists": "Une demande d'effacement est déjà en cours",
  "erasure.cannotDeactivateSelf": "Vous ne pouvez pas désactiver votre propre compte de cette façon",

  "owners.userNotFound": "Utilisateur introuvable (id {userId})",
  "owners.portalUserMustBeOwner": "Le compte portail doit être de type propriétaire",
  "owners.portalUserMustNotHaveOwnerId": "Les comptes propriétaire portail ne doivent pas avoir ownerId",
  "owners.duplicatePortalUser": "Un propriétaire avec ce compte portail existe déjà",
  "owners.duplicateIdentity": "Un propriétaire avec cette identité existe déjà",
  "owners.riderNeedsAccount": "Seul un propriétaire disposant d'un compte de connexion peut aussi être conducteur",
  "owners.hasSales": "Ce propriétaire a acheté des motos (vente {saleNumber}) et ne peut pas être supprimé",

  "wallets.ownerNotFound": "Propriétaire introuvable (id {ownerId})",
  "wallets.walletExists": "Un portefeuille existe déjà pour ce propriétaire",
  "wallets.notEmptyOrHasHistory":
    "Ce portefeuille ne peut pas être supprimé : il a encore un solde ou un historique",

  "bikes.assignOwnerBeforeRider": "Affectez un propriétaire de flotte avant d'attribuer un conducteur",
  "bikes.ownerNotFound": "Propriétaire introuvable (id {ownerId})",
  "bikes.warehouseNoBatteryOnCreate":
    "Les motos en entrepôt ne peuvent pas être créées avec une batterie installée",
  "bikes.warehouseNoBattery": "Les motos en entrepôt ne peuvent pas avoir de batterie installée",
  "bikes.duplicateIdentity": "Une moto avec cette immatriculation ou ce numéro de série existe déjà",
  "bikes.riderRequiresBattery":
    "Une batterie doit être installée sur la moto avant d'y affecter un conducteur",
  "bikes.batteryViaSwapOnly":
    "Installez ou retirez les batteries sur les motos uniquement via une opération d'échange",

  "batteries.serialQueryRequired": "Le paramètre serialNumber est requis",
  "batteries.duplicateSerial": "Une batterie avec ce numéro de série existe déjà",
  "batteries.bikeAndStation":
    "Une batterie ne peut pas être sur une moto et une station en même temps",
  "batteries.bikeHasDifferentBattery":
    "Cette moto a déjà une autre batterie. Retirez-la avant d'assigner ce pack.",
  "batteries.warehouseBikeInstall":
    "Impossible d'installer une batterie sur une moto encore en stock entrepôt. Sortez-la d'abord vers une flotte.",
  "batteries.stationRequiresInventory":
    "Affectez une batterie à une station uniquement lorsqu'elle est en stock entrepôt",
  "batteries.bikeViaSwapOnly":
    "Déplacez les batteries entre stations et motos uniquement via une opération d'échange",
  "batteries.notAssignable":
    "Les batteries défectueuses, immobilisées, en maintenance ou retirées ne peuvent pas être affectées à une station ou une moto. Changez d'abord le statut.",
  "batteries.chargingRequiresStation": "Le statut « en charge » exige une affectation à une station.",
  "batteries.inUseRequiresBike": "Le statut « en utilisation » exige une affectation à une moto.",

  "stations.uniqueCodeFailed": "Impossible d'attribuer un code station unique ; réessayez",

  "warehouses.uniqueCodeFailed": "Impossible d'attribuer un code entrepôt unique ; réessayez",
  "warehouses.hasStock": "Impossible de supprimer un entrepôt qui contient encore du stock",
  "stations.duplicateCode": "Une station avec ce code existe déjà",
  "stations.invalidUpdate": "La station n'a pas pu être mise à jour.",

  "uploads.photoRequired": "Un fichier photo est requis",
  "uploads.photoTooLarge": "La photo doit faire 5 Mo ou moins",
  "uploads.photoInvalidType": "La photo doit être JPEG, PNG, WebP ou GIF",

  "incidents.alreadyClosed": "Cet incident est déjà clos",
  "incidents.batteryNotFound": "Batterie introuvable (id {batteryId})",
  "incidents.batteryWrongStation": "La batterie n'est pas à votre station assignée",
  "incidents.batteryAlreadyFaulty": "La batterie est déjà marquée défectueuse",
  "incidents.openIncidentExists": "Un incident ouvert existe déjà pour cette batterie",
  "incidents.swapNotFound": "Transaction d'échange introuvable (id {swapId})",
  "incidents.swapWrongStation": "La transaction n'est pas à votre station",
  "incidents.trackIdFailed": "Impossible d'allouer un ID incident ; réessayez",
  "incidents.batteryMissing": "Batterie introuvable",
  "incidents.invalidAction": "Cette action n'est pas autorisée pour l'incident",
  "incidents.cannotPostMessage": "Vous ne pouvez pas publier de message sur cet incident dans son état actuel",
  "incidents.batteryLeftStation":
    "La batterie n'est plus à la station signalée ; impossible de marquer endommagée",
  "incidents.batteryMountedOnBike":
    "La batterie est sur une moto ; terminez l'échange avant de marquer endommagée",

  "inventory.warehouseBikeNoBattery": "Les motos en entrepôt ne peuvent pas avoir de batterie installée",
  "inventory.warehouseNotFound": "Entrepôt introuvable",
  "inventory.warehouseInactive": "Entrepôt inactif — réception impossible",
  "inventory.bikeReturnRequiresStation":
    "Retournez une moto à l'entrepôt seulement après enregistrement en station (sans conducteur ni batterie)",
  "inventory.transferSameWarehouse": "Impossible de transférer le stock vers le même entrepôt",
  "inventory.transferItemNotInWarehouse": "Un ou plusieurs articles ne sont pas dans cet entrepôt",
  "inventory.duplicateBike": "Une moto avec cette immatriculation, ce châssis ou ce numéro de série existe déjà",
  "inventory.duplicateBattery": "Une batterie avec ce numéro de série existe déjà",
  "inventory.notBike": "Cet enregistrement d'inventaire n'est pas une moto",
  "inventory.ownerNotFound": "Propriétaire introuvable (id {ownerId})",
  "inventory.notBattery": "Cet enregistrement d'inventaire n'est pas une batterie",
  "inventory.batteryNotInStock": "Cette batterie n'est pas en stock à l'entrepôt",
  "inventory.stationNotFound": "Station introuvable (id {stationId})",
  "inventory.bikeIssueRequiresSale": "Les motos en stock passent aux propriétaires par une vente. Enregistrez une vente et remettez la moto depuis Ventes.",
  "inventory.bikeHeldBySale": "Cette moto est réservée pour la vente {saleNumber}",
  "inventory.bikeHasSales": "Cette moto a une vente enregistrée ({saleNumber}) et ne peut pas être retirée",

  "companyAccounts.duplicateAccount": "Un compte société avec ce numéro existe déjà",

  "violations.entityNotFound": "{label} introuvable (id {id})",
  "violations.stationNotFound": "Station introuvable (id {id})",
  "violations.duplicateTrackId": "Une infraction avec cet ID de suivi existe déjà",

  "ledger.lineSingleAccount": "Chaque ligne doit référencer exactement un compte",
  "ledger.exactlyTwoLines": "Les écritures nécessitent exactement deux lignes",
  "ledger.positiveAmount": "Le montant de la ligne doit être positif",
  "ledger.debitCreditMatch": "Les montants débit et crédit doivent correspondre",
  "ledger.oneDebitOneCredit": "Il faut une ligne débit et une ligne crédit",
  "ledger.insufficientCompanyBalance": "Solde du compte société insuffisant",
  "ledger.insufficientWalletBalance": "Solde portefeuille insuffisant",
  "ledger.floatTopUpAccounts": "Le rechargement flottant doit débiter le compte société et créditer le portefeuille",
  "ledger.floatTopUpReferenceRequired": "Les rechargements flottants nécessitent une preuve de paiement : le numéro de reçu pour les espèces, ou la référence de la transaction",
  "ledger.floatTopUpPhoneRequired": "Le numéro Mobile Money utilisé est requis",
  "ledger.companyFloatCreditReferenceRequired":
    "La référence de virement est requise pour créditer le flottant",
  "ledger.companyFloatSourceAccountMissing":
    "Le compte source de flottant société n'est pas configuré. Exécutez seed:ledger-accounts.",
  "ledger.currencyMismatchCompanyRevenue":
    "Les devises du compte société et de la source de flottant doivent correspondre",
  "ledger.agentTopUpInvalid": "Écritures de rechargement agent invalides",
  "ledger.agentTopUpWalletPair":
    "Le rechargement agent doit débiter le portefeuille agent et créditer un autre portefeuille",
  "ledger.revenueAccountMissing":
    "Le compte revenus « {code} » n'est pas configuré. Exécutez seed:ledger-accounts.",
  "ledger.agentTopUpReferenceRequired": "externalReference est requis pour le rechargement agent",
  "ledger.swapFeeAccounts": "Les frais d'échange doivent débiter le portefeuille et créditer le compte revenus",
  "ledger.currencyMismatchWalletCompany": "Les devises portefeuille et compte société doivent correspondre",
  "ledger.topUpPositive": "Le montant du rechargement doit être positif",
  "ledger.sourceNotAgentFloat": "Le portefeuille source n'est pas un flottant agent",
  "ledger.agentFloatWrongUser": "Le flottant agent n'appartient pas à l'utilisateur actif",
  "ledger.topUpTargetRiderOrOwner": "La cible doit être un portefeuille conducteur ou propriétaire",
  "ledger.agentTargetCurrencyMismatch": "Les devises flottant et cible doivent correspondre",
  "ledger.transferInvalid": "Transfert entre portefeuilles invalide",
  "ledger.swapFeePositive": "Le montant des frais d'échange doit être positif",
  "ledger.currencyMismatchWalletRevenue": "Les devises portefeuille et revenus doivent correspondre",
  "ledger.salePaymentAccounts": "Comptes invalides pour un paiement de vente",
  "ledger.salePaymentReferenceRequired": "Les paiements en espèces nécessitent le numéro de reçu ; les paiements mobile money et virement bancaire nécessitent leur référence",
  "ledger.salePaymentCurrencyMismatch": "La devise du paiement ne correspond pas à la vente",
  "ledger.agentCommissionAccounts": "La commission agent doit débiter un compte système et créditer le flottant de l'agent",

  "sales.ownerNotFound": "Propriétaire introuvable (id {ownerId})",
  "sales.ownerInactive": "Ce propriétaire n'est pas actif",
  "sales.bikeNotFound": "Moto introuvable (id {bikeId})",
  "sales.bikeNotInStock": "La moto {plateNumber} n'est pas en stock entrepôt",
  "sales.bikeAlreadyHeld": "Cette moto est déjà réservée pour la vente {saleNumber}",
  "sales.totalNotPositive": "Le prix après remise doit être supérieur à zéro",
  "sales.amountPrecision": "Les montants ont au plus deux décimales",
  "sales.instalmentTermsRequired": "Un plan échelonné nécessite un acompte, un montant d'échéance, une fréquence, un nombre et une première échéance",
  "sales.instalmentTermsNotAllowed": "Une vente au comptant n'a pas d'échéances",
  "sales.depositOutOfRange": "L'acompte doit être positif ou nul et inférieur au prix total",
  "sales.instalmentsDoNotCoverBalance": "Les échéances doivent couvrir le solde financé ({financed}), la dernière étant supérieure à zéro",
  "sales.invalidStatusTransition": "Une vente {from} ne peut pas passer à {to}",
  "sales.termsLockedAfterPayment": "Le prix et le plan ne peuvent plus changer après un paiement. Annulez et revendez.",
  "sales.paymentExceedsBalance": "Le paiement dépasse le solde restant ({outstanding})",
  "sales.nothingOwed": "Rien n'est dû sur cette vente",
  "sales.ownerWalletMissing": "Ce propriétaire n'a pas de portefeuille",
  "sales.handoverPaymentShort": "La remise nécessite {required} payés ; {paid} reçus à ce jour",
  "sales.idempotencyKeyReused": "Cette requête a déjà servi pour une autre vente ou un autre paiement",
  "sales.notEditable": "Seules les ventes réservées peuvent être modifiées",
  "sales.closed": "Cette vente n'accepte plus de paiements ({status})",
  "ledger.accountCodeMissing": "Le compte de revenus « {code} » n'est pas configuré",
  "ledger.agentInactive": "Le compte agent n'est pas actif",
  "ledger.amountPrecision": "Les montants peuvent avoir au plus deux décimales",
  "ledger.floatTargetMustBeAgent":
    "Le float de l'entreprise ne peut créditer qu'un portefeuille agent. Les propriétaires et conducteurs sont rechargés par un agent.",
  "ledger.minTwoLines": "Les transactions comptables nécessitent au moins deux lignes",
  "ledger.refundExceedsCapture": "Aucun prélèvement correspondant n'a été trouvé à rembourser",
  "ledger.topUpTargetInactive": "Le compte du titulaire du portefeuille n'est pas actif",

  "receipts.amountAboveMax": "Le montant doit être au plus {max}",
  "receipts.amountBelowMin": "Le montant doit être au moins {min}",
  "receipts.amountPositive": "Le montant doit être supérieur à zéro",
  "receipts.amountStepInvalid": "Le montant doit être un multiple de {step}",
  "receipts.discountInvalid": "Le code de réduction « {code} » n'est pas valide",
  "receipts.invalidLocale": "Langue de reçu non prise en charge",
  "receipts.receiptAccessDenied": "Vous ne pouvez réimprimer que les reçus que vous avez émis",
  "receipts.receiptNotFound": "Reçu introuvable",
  "lookup.notFound": "Aucune transaction ne porte ce numéro",
  "receipts.riderWalletRequired": "Les recharges ne peuvent aller qu'à un portefeuille conducteur ou propriétaire",
  "receipts.walletCreditZero": "Le crédit du portefeuille doit être supérieur à zéro",
  "receipts.commissionConfigInvalid": "Le paramètre de commission agent {setting} n'est pas valide. Demandez à un administrateur de corriger la configuration du serveur.",

  "agents.duplicateAgent": "Un agent avec ce compte portail ou portefeuille existe déjà",
  "agents.duplicatePortalUser": "Un agent avec ce compte portail existe déjà",
  "agents.searchTooShort": "Saisissez au moins 2 caractères",
  "agents.floatNotEmpty": "Cet agent a encore du float dans son portefeuille ; videz-le avant de le désactiver",
  "agents.multipleNameMatches":
    "Plusieurs conducteurs ou propriétaires correspondent — utilisez le téléphone.",
  "agents.multipleNameMatchesNarrow":
    "Plusieurs correspondances — affinez la recherche ou utilisez le téléphone.",
  "agents.floatWalletMissing": "Le portefeuille flottant agent n'est pas configuré",
  "agents.userNotFound": "Utilisateur introuvable (id {userId})",
  "agents.linkedMustBeAgent": "Le compte lié doit être de type agent",
  "agents.portalNoOwnerId": "Les comptes agent portail ne doivent pas avoir ownerId",
  "agents.profileExists": "Cet utilisateur a déjà un profil agent",

  "cards.duplicateCard": "Une carte NFC avec ce jeton ou numéro de série existe déjà",
  "cards.cardNotLinked": "Cette carte n'est liée à aucun conducteur",
  "cards.expiryInPast": "La date d'expiration doit être dans le futur",

  "roles.duplicateRole": "Un rôle avec ce nom existe déjà",
  "roles.unknownPermission": "Permission inconnue : {names}",

  "fleet.userNotFound": "Utilisateur introuvable (id {userId})",
  "fleet.assignedMustBeRiderOrOwner": "L'utilisateur affecté doit être conducteur ou propriétaire",
  "fleet.riderWrongOwner": "Le conducteur n'appartient pas à ce propriétaire de moto",
  "fleet.ownerAccountMismatch": "Le compte propriétaire ne correspond pas au propriétaire de la moto",
  "fleet.ridersRequireOwnerId": "Les conducteurs doivent être rattachés à une flotte (ownerId)",
  "fleet.ownerPortalNoOwnerId":
    "Les comptes propriétaire portail ne doivent pas définir ownerId ; liez via Owner.userId",
  "fleet.agentNoOwnerId": "Les comptes agent ne doivent pas avoir ownerId",
  "fleet.onlyRidersOwnerId": "Seuls les conducteurs peuvent avoir ownerId",
  "fleet.riderNoFleetOwner": "Le conducteur n'est pas affecté à un propriétaire de flotte",
  "fleet.ownerWalletMissing": "Portefeuille propriétaire introuvable pour le paiement",

  "validation.failed": "Un ou plusieurs champs sont invalides.",
  "validation.required": "{field} est obligatoire",
  "validation.invalid": "{field} est invalide",
  "validation.isEmail": "{field} doit être une adresse e-mail valide",
  "validation.isIn": "{field} a une valeur non autorisée",
  "validation.isInt": "{field} doit être un entier",
  "validation.isBoolean": "{field} doit être vrai ou faux",
  "validation.isEnum": "{field} a une valeur non autorisée",
  "validation.minLength": "{field} est trop court",
  "validation.maxLength": "{field} est trop long",
  "validation.isString": "{field} doit être du texte",
  "validation.isNumber": "{field} doit être un nombre",
  "validation.min": "{field} est trop petit",
  "validation.max": "{field} est trop grand",
  "validation.whitelistValidation": "{field} n'est pas autorisé",
  "validation.forbidNonWhitelisted": "{field} n'est pas autorisé",
} as const;