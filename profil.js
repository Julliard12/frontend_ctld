// ===== Protection de la page =====
requireAuth();

// ===== Références DOM =====
const chargementProfil = document.getElementById("chargement-profil");
const contenuProfil = document.getElementById("contenu-profil");
const alertGlobal = document.getElementById("alert-global");
const alertSucces = document.getElementById("alert-succes");

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function formatDate(dateStr) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("fr-FR");
}

function afficherErreur(message) {
  alertGlobal.textContent = message;
  alertGlobal.classList.add("visible");
  setTimeout(() => alertGlobal.classList.remove("visible"), 6000);
}

function afficherSucces(message) {
  alertSucces.textContent = message;
  alertSucces.classList.add("visible");
  setTimeout(() => alertSucces.classList.remove("visible"), 4000);
}

// ===== Chargement du profil =====
document.addEventListener("DOMContentLoaded", async () => {
  try {
    const profil = await monProfil();

    document.getElementById("profil-nom-complet").textContent = `${profil.nom} ${profil.prenom}`;
    document.getElementById("profil-matricule").textContent = `#${String(profil.id_employe).padStart(4, "0")}`;
    document.getElementById("profil-initiales").textContent =
      `${(profil.nom || "?")[0]}${(profil.prenom || "?")[0]}`.toUpperCase();

    document.getElementById("profil-email").textContent = profil.email || "—";
    document.getElementById("profil-telephone").textContent = profil.telephone || "—";
    document.getElementById("profil-date-naissance").textContent = formatDate(profil.date_naissance);
    document.getElementById("profil-date-embauche").textContent = formatDate(profil.date_embauche);
    document.getElementById("profil-service").textContent = profil.nom_service || "—";
    document.getElementById("profil-role").textContent = profil.libelle_role || "—";
    document.getElementById("profil-statut").textContent = profil.statut_compte || "—";
    document.getElementById("profil-poste").value = profil.poste || "";

    chargementProfil.style.display = "none";
    contenuProfil.style.display = "block";
  } catch (err) {
    afficherErreur(err.message);
    chargementProfil.textContent = "Impossible de charger le profil.";
  }
});

// ===== Modifier le poste =====
document.getElementById("btn-enregistrer-poste").addEventListener("click", async () => {
  const btn = document.getElementById("btn-enregistrer-poste");
  const poste = document.getElementById("profil-poste").value.trim();

  btn.disabled = true;
  btn.textContent = "Enregistrement…";

  try {
    await modifierMonPoste(poste);
    afficherSucces("Poste mis à jour avec succès.");
  } catch (err) {
    afficherErreur(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "Enregistrer le poste";
  }
});

// ===== Déconnexion =====
document.getElementById("btn-logout").addEventListener("click", logout);
