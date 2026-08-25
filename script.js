// ===== Protection de la page =====
requireAuth();

// ===== Vérification du rôle (accès réservé RH / Admin) =====
const utilisateurConnecte = getUtilisateurConnecte();
const roleConnecte = utilisateurConnecte ? utilisateurConnecte.role : null;
const aAccesPersonnel = ["RH", "Admin"].includes(roleConnecte);

// ===== Références DOM =====
const corpsTableau = document.getElementById("corps-tableau");
const compteur = document.getElementById("compteur");
const recherche = document.getElementById("recherche");
const alertGlobal = document.getElementById("alert-global");

const modalOverlay = document.getElementById("modal-overlay");
const modalTitre = document.getElementById("modal-titre");
const formAgent = document.getElementById("form-agent");
const alertModal = document.getElementById("alert-modal");
const champsCreationUniquement = document.getElementById("champs-creation-uniquement");
const champStatutWrap = document.getElementById("champ-statut");

const champId = document.getElementById("agent-id");
const champNom = document.getElementById("agent-nom");
const champPrenom = document.getElementById("agent-prenom");
const champPoste = document.getElementById("agent-poste");
const champStatut = document.getElementById("agent-statut");
const champEmail = document.getElementById("agent-email");
const champMotDePasse = document.getElementById("agent-motdepasse");
const champDateEmbauche = document.getElementById("agent-date-embauche");
const champIdService = document.getElementById("agent-id-service");
const champIdRole = document.getElementById("agent-id-role");

let listeAgents = [];

// ===== Chargement initial =====
document.addEventListener("DOMContentLoaded", () => {
  if (!aAccesPersonnel) {
    document.getElementById("btn-nouveau").style.display = "none";
    recherche.style.display = "none";
    corpsTableau.innerHTML = `
      <tr><td colspan="5">
        <div class="empty-state">
          <span class="eyebrow">Accès restreint</span>
          Cette section est réservée aux rôles RH et Admin.
        </div>
      </td></tr>`;
    compteur.textContent = "";
    return;
  }
  chargerAgents();
});

async function chargerAgents() {
  try {
    const data = await listerEmployes();
    listeAgents = Array.isArray(data) ? data : [];
    afficherAgents(listeAgents);
  } catch (err) {
    afficherErreurGlobale(err.message);
    corpsTableau.innerHTML = `<tr class="loading-row"><td colspan="5">Impossible de charger le registre. ${err.message.includes("rôle") || err.message.includes("autoris") ? "" : ""}</td></tr>`;
  }
}

function avatarHtml(agent, taille = "") {
  const initiales = `${(agent.nom || "?")[0] || "?"}${(agent.prenom || "?")[0] || "?"}`.toUpperCase();
  if (agent.photo) {
    return `<img src="${agent.photo}" class="avatar ${taille}" alt="">`;
  }
  return `<div class="avatar ${taille}">${initiales}</div>`;
}

function afficherAgents(agents) {
  compteur.textContent = `${agents.length} agent${agents.length === 1 ? "" : "s"}`;

  if (agents.length === 0) {
    corpsTableau.innerHTML = `
      <tr><td colspan="5">
        <div class="empty-state">
          <span class="eyebrow">Registre vide</span>
          Aucun agent ne correspond à cette recherche.
        </div>
      </td></tr>`;
    return;
  }

  corpsTableau.innerHTML = agents.map(agent => `
    <tr>
      <td class="nom-cell">
        <div class="nom-cell-flex">
          ${avatarHtml(agent)}
          <div>
            <strong>${escapeHtml(agent.nom)} ${escapeHtml(agent.prenom)}</strong>
            <span>${escapeHtml(agent.nom_service || "—")} · ${escapeHtml(agent.libelle_role || "")}</span>
          </div>
        </div>
      </td>
      <td><span class="matricule">#${String(agent.id_employe).padStart(4, "0")}</span></td>
      <td>${escapeHtml(agent.poste || "—")}</td>
      <td>
        <span class="badge-statut ${agent.statut_compte === "Inactif" ? "inactif" : "actif"}">
          ${agent.statut_compte === "Inactif" ? "Inactif" : "Actif"}
        </span>
      </td>
      <td>
        <div class="row-actions">
          <button type="button" data-action="editer" data-id="${agent.id_employe}">Modifier</button>
          <button type="button" class="danger" data-action="supprimer" data-id="${agent.id_employe}">Supprimer</button>
        </div>
      </td>
    </tr>
  `).join("");
}

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function afficherErreurGlobale(message) {
  alertGlobal.textContent = message;
  alertGlobal.classList.add("visible");
  setTimeout(() => alertGlobal.classList.remove("visible"), 6000);
}

// ===== Recherche locale =====
recherche.addEventListener("input", () => {
  const terme = recherche.value.trim().toLowerCase();
  const filtres = listeAgents.filter(agent =>
    `${agent.nom} ${agent.prenom} ${agent.poste}`.toLowerCase().includes(terme)
  );
  afficherAgents(filtres);
});

// ===== Actions sur les lignes =====
corpsTableau.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;

  const id = btn.dataset.id;
  const agent = listeAgents.find(a => String(a.id_employe) === String(id));

  if (btn.dataset.action === "editer") {
    ouvrirModale(agent);
  } else if (btn.dataset.action === "supprimer") {
    confirmerSuppression(agent);
  }
});

async function confirmerSuppression(agent) {
  const ok = confirm(`Désactiver ${agent.nom} ${agent.prenom} du registre ?`);
  if (!ok) return;

  try {
    await supprimerEmploye(agent.id_employe);
    await chargerAgents();
  } catch (err) {
    afficherErreurGlobale(err.message);
  }
}

// ===== Modale : ouverture / fermeture =====
document.getElementById("btn-nouveau").addEventListener("click", () => ouvrirModale(null));
document.getElementById("btn-annuler").addEventListener("click", fermerModale);
modalOverlay.addEventListener("click", (e) => {
  if (e.target === modalOverlay) fermerModale();
});

function ouvrirModale(agent) {
  alertModal.classList.remove("visible");
  formAgent.reset();

  if (agent) {
    // Édition : on masque les champs réservés à la création
    modalTitre.textContent = "Modifier l'agent";
    champsCreationUniquement.style.display = "none";
    champStatutWrap.style.display = "block";

    champId.value = agent.id_employe;
    champNom.value = agent.nom || "";
    champPrenom.value = agent.prenom || "";
    champPoste.value = agent.poste || "";
    champStatut.value = agent.statut_compte === "Inactif" ? "Inactif" : "Actif";
  } else {
    // Création : on affiche les champs requis par /auth/register
    modalTitre.textContent = "Nouvel agent";
    champsCreationUniquement.style.display = "block";
    champStatutWrap.style.display = "none";
    champId.value = "";
  }

  modalOverlay.classList.add("visible");
}

function fermerModale() {
  modalOverlay.classList.remove("visible");
}

// ===== Soumission du formulaire (création ou édition) =====
formAgent.addEventListener("submit", async (e) => {
  e.preventDefault();
  alertModal.classList.remove("visible");

  const btnEnregistrer = document.getElementById("btn-enregistrer");
  btnEnregistrer.disabled = true;
  btnEnregistrer.textContent = "Enregistrement…";

  try {
    if (champId.value) {
      // Modification d'un agent existant
      const donnees = {
        nom: champNom.value.trim(),
        prenom: champPrenom.value.trim(),
        poste: champPoste.value.trim(),
        statut_compte: champStatut.value
      };
      await modifierEmploye(champId.value, donnees);
    } else {
      // Création d'un nouvel agent (via /auth/register)
      const donnees = {
        nom: champNom.value.trim(),
        prenom: champPrenom.value.trim(),
        email: champEmail.value.trim(),
        mot_de_passe: champMotDePasse.value,
        date_embauche: champDateEmbauche.value,
        poste: champPoste.value.trim(),
        id_service: Number(champIdService.value),
        id_role: Number(champIdRole.value)
      };
      await creerEmploye(donnees);
    }
    fermerModale();
    await chargerAgents();
  } catch (err) {
    alertModal.textContent = err.message;
    alertModal.classList.add("visible");
  } finally {
    btnEnregistrer.disabled = false;
    btnEnregistrer.textContent = "Enregistrer";
  }
});

// ===== Déconnexion =====
document.getElementById("btn-logout").addEventListener("click", logout);