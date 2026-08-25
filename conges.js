// ===== Protection de la page =====
requireAuth();

// ===== Rôle de l'utilisateur connecté =====
const utilisateur = getUtilisateurConnecte();
const role = utilisateur ? utilisateur.role : null;
const peutValider = ["Manager", "RH", "Admin"].includes(role);
const peutVoirSoldesEquipe = ["RH", "Admin"].includes(role); // GET /soldes est réservé RH/Admin côté back
const anneeEnCours = new Date().getFullYear();

// Masquer le lien "Personnel" du menu si l'utilisateur n'y a pas accès (réservé RH/Admin)
document.querySelectorAll('a[href="personnel.html"]').forEach(el => {
  if (!["RH", "Admin"].includes(role)) el.style.display = "none";
});

// ===== Références DOM =====
const corpsMesDemandes = document.getElementById("corps-mes-demandes");
const compteurMine = document.getElementById("compteur-mine");
const corpsToutesDemandes = document.getElementById("corps-toutes-demandes");
const filtreStatut = document.getElementById("filtre-statut");
const alertGlobal = document.getElementById("alert-global");
const corpsMesSoldes = document.getElementById("corps-mes-soldes");
const corpsSoldesEquipe = document.getElementById("corps-soldes-equipe");

const modalOverlay = document.getElementById("modal-overlay");
const formConge = document.getElementById("form-conge");
const alertModal = document.getElementById("alert-modal");

const modalValidationOverlay = document.getElementById("modal-validation-overlay");
const alertValidation = document.getElementById("alert-validation");
const commentaireValidation = document.getElementById("commentaire-validation");

let demandeEnCoursDeTraitement = null; // id de la demande sélectionnée pour validation/refus

// ===== Onglets =====
function activerOnglet(nomOnglet) {
  document.querySelectorAll(".tab-button").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.tab === nomOnglet);
  });
  document.querySelectorAll(".tab-panel").forEach(panel => {
    panel.classList.toggle("active", panel.id === `panel-${nomOnglet}`);
  });
}

document.querySelectorAll(".tab-button").forEach(btn => {
  btn.addEventListener("click", () => activerOnglet(btn.dataset.tab));
});

// Afficher les onglets réservés selon le rôle
if (peutValider) {
  document.getElementById("tab-btn-validation").style.display = "inline-block";
}
if (peutVoirSoldesEquipe) {
  document.getElementById("tab-btn-soldes-equipe").style.display = "inline-block";
}

// ===== Chargement initial =====
document.addEventListener("DOMContentLoaded", () => {
  chargerMesDemandes();
  chargerMesSoldes();

  if (peutValider) {
    chargerToutesLesDemandes();
  }

  if (peutVoirSoldesEquipe) {
    chargerSoldesEquipe();
  }
});

function afficherErreurGlobale(message) {
  alertGlobal.textContent = message;
  alertGlobal.classList.add("visible");
  setTimeout(() => alertGlobal.classList.remove("visible"), 6000);
}

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function classeStatut(statut) {
  if (statut === "Validée") return "actif";
  if (statut === "Refusée") return "inactif";
  return "attente"; // "En attente"
}

// ===== Mes demandes =====
async function chargerMesDemandes() {
  try {
    const demandes = await listerMesConges();
    compteurMine.textContent = `${demandes.length} demande${demandes.length === 1 ? "" : "s"}`;

    if (demandes.length === 0) {
      corpsMesDemandes.innerHTML = `<tr><td colspan="5"><div class="empty-state">Aucune demande pour le moment.</div></td></tr>`;
      return;
    }

    corpsMesDemandes.innerHTML = demandes.map(d => `
      <tr>
        <td>${escapeHtml(d.libelle_type)}</td>
        <td>${formatDate(d.date_debut)} → ${formatDate(d.date_fin)}</td>
        <td>${d.nb_jours}</td>
        <td><span class="badge-statut ${classeStatut(d.statut)}">${escapeHtml(d.statut)}</span></td>
        <td>${escapeHtml(d.motif || "—")}</td>
      </tr>
    `).join("");
  } catch (err) {
    afficherErreurGlobale(err.message);
  }
}

function formatDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  return d.toLocaleDateString("fr-FR");
}

// ===== Mes soldes (filtré sur l'année en cours, car /soldes/mine renvoie tout) =====
async function chargerMesSoldes() {
  try {
    const tousLesSoldes = await listerMesSoldes();
    const soldes = tousLesSoldes.filter(s => s.annee === anneeEnCours);

    document.getElementById("annee-solde").textContent = anneeEnCours;

    if (soldes.length === 0) {
      corpsMesSoldes.innerHTML = `<tr><td colspan="4"><div class="empty-state">Aucun solde initialisé pour ${anneeEnCours}.</div></td></tr>`;
      return;
    }

    corpsMesSoldes.innerHTML = soldes.map(s => `
      <tr>
        <td>${escapeHtml(s.libelle_type)}</td>
        <td>${s.solde_initial}</td>
        <td>${s.solde_consomme}</td>
        <td><strong>${s.solde_restant === null ? "—" : s.solde_restant}</strong></td>
      </tr>
    `).join("");
  } catch (err) {
    afficherErreurGlobale(err.message);
  }
}

// ===== Soldes de l'équipe (RH / Admin uniquement) =====
// Le back-end n'a pas de route "tous les employés d'un coup" :
// on récupère la liste des employés, puis on interroge le solde de chacun.
async function chargerSoldesEquipe() {
  try {
    const employes = await listerEmployes();

    const resultats = await Promise.all(
      employes.map(async (emp) => {
        try {
          const soldes = await listerSoldeEmploye(emp.id_employe);
          return soldes
            .filter(s => s.annee === anneeEnCours)
            .map(s => ({ ...s, nom: emp.nom, prenom: emp.prenom }));
        } catch (_) {
          return []; // si un employé n'a pas encore de solde, on l'ignore silencieusement
        }
      })
    );

    const toutesLesLignes = resultats.flat();

    if (toutesLesLignes.length === 0) {
      corpsSoldesEquipe.innerHTML = `<tr><td colspan="5"><div class="empty-state">Aucun solde initialisé pour ${anneeEnCours}.</div></td></tr>`;
      return;
    }

    corpsSoldesEquipe.innerHTML = toutesLesLignes.map(s => `
      <tr>
        <td>${escapeHtml(s.nom)} ${escapeHtml(s.prenom)}</td>
        <td>${escapeHtml(s.libelle_type)}</td>
        <td>${s.solde_initial}</td>
        <td>${s.solde_consomme}</td>
        <td><strong>${s.solde_restant === null ? "—" : s.solde_restant}</strong></td>
      </tr>
    `).join("");
  } catch (err) {
    afficherErreurGlobale(err.message);
  }
}

// ===== Toutes les demandes (Manager / RH / Admin) =====
async function chargerToutesLesDemandes() {
  try {
    const statut = filtreStatut.value || null;
    const demandes = await listerToutesLesDemandes(statut);

    if (demandes.length === 0) {
      corpsToutesDemandes.innerHTML = `<tr><td colspan="6"><div class="empty-state">Aucune demande.</div></td></tr>`;
      return;
    }

    corpsToutesDemandes.innerHTML = demandes.map(d => `
      <tr>
        <td>${escapeHtml(d.nom)} ${escapeHtml(d.prenom)}</td>
        <td>${escapeHtml(d.libelle_type)}</td>
        <td>${formatDate(d.date_debut)} → ${formatDate(d.date_fin)}</td>
        <td>${d.nb_jours}</td>
        <td><span class="badge-statut ${classeStatut(d.statut)}">${escapeHtml(d.statut)}</span></td>
        <td>
          ${d.statut === "En attente" ? `<div class="row-actions"><button type="button" data-id="${d.id_demande}" class="btn-traiter">Traiter</button></div>` : ""}
          ${d.statut === "Validée" ? `<div class="row-actions"><button type="button" data-id="${d.id_demande}" class="danger btn-annuler-conge">Annuler</button></div>` : ""}
        </td>
      </tr>
    `).join("");
  } catch (err) {
    afficherErreurGlobale(err.message);
  }
}

if (peutValider) {
  filtreStatut.addEventListener("change", chargerToutesLesDemandes);

  corpsToutesDemandes.addEventListener("click", async (e) => {
    const btnTraiter = e.target.closest(".btn-traiter");
    if (btnTraiter) {
      demandeEnCoursDeTraitement = btnTraiter.dataset.id;
      commentaireValidation.value = "";
      alertValidation.classList.remove("visible");
      modalValidationOverlay.classList.add("visible");
      return;
    }

    const btnAnnuler = e.target.closest(".btn-annuler-conge");
    if (btnAnnuler) {
      const ok = confirm("Annuler cette demande déjà validée ? Le solde sera restauré.");
      if (!ok) return;

      try {
        await annulerConge(btnAnnuler.dataset.id);
        await chargerToutesLesDemandes();
        await chargerMesDemandes();
        if (peutVoirSoldesEquipe) await chargerSoldesEquipe();
      } catch (err) {
        afficherErreurGlobale(err.message);
      }
    }
  });

  document.getElementById("btn-annuler-validation").addEventListener("click", () => {
    modalValidationOverlay.classList.remove("visible");
  });

  document.getElementById("btn-valider").addEventListener("click", () => traiterDemande("Validé"));
  document.getElementById("btn-refuser").addEventListener("click", () => traiterDemande("Refusé"));
}

async function traiterDemande(decision) {
  try {
    await validerConge(demandeEnCoursDeTraitement, decision, commentaireValidation.value.trim());
    modalValidationOverlay.classList.remove("visible");
    await chargerToutesLesDemandes();
    await chargerMesDemandes();
    if (peutVoirSoldesEquipe) await chargerSoldesEquipe();
  } catch (err) {
    alertValidation.textContent = err.message;
    alertValidation.classList.add("visible");
  }
}

// ===== Nouvelle demande (tous les employés) =====
document.getElementById("btn-nouvelle-demande").addEventListener("click", () => {
  formConge.reset();
  alertModal.classList.remove("visible");
  modalOverlay.classList.add("visible");
});

document.getElementById("btn-annuler").addEventListener("click", () => {
  modalOverlay.classList.remove("visible");
});

modalOverlay.addEventListener("click", (e) => {
  if (e.target === modalOverlay) modalOverlay.classList.remove("visible");
});

formConge.addEventListener("submit", async (e) => {
  e.preventDefault();
  alertModal.classList.remove("visible");

  const btn = document.getElementById("btn-envoyer");
  btn.disabled = true;
  btn.textContent = "Envoi…";

  try {
    const donnees = {
      id_type_conge: Number(document.getElementById("conge-type").value),
      date_debut: document.getElementById("conge-debut").value,
      date_fin: document.getElementById("conge-fin").value,
      motif: document.getElementById("conge-motif").value.trim()
    };

    await creerDemandeConge(donnees);
    modalOverlay.classList.remove("visible");
    await chargerMesDemandes();
    if (peutValider) await chargerToutesLesDemandes();
  } catch (err) {
    alertModal.textContent = err.message;
    alertModal.classList.add("visible");
  } finally {
    btn.disabled = false;
    btn.textContent = "Envoyer la demande";
  }
});

// ===== Déconnexion =====
document.getElementById("btn-logout").addEventListener("click", logout);