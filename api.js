// ===== Gestion du token JWT =====
function getToken() {
  return localStorage.getItem("ctld_token");
}

function setToken(token) {
  localStorage.setItem("ctld_token", token);
}

function clearToken() {
  localStorage.removeItem("ctld_token");
}

function isAuthenticated() {
  return !!getToken();
}

function requireAuth() {
  if (!isAuthenticated()) {
    window.location.href = "login.html";
  }
}

function logout() {
  clearToken();
  window.location.href = "login.html";
}

// ===== Fonction générique d'appel API =====
async function apiRequest(url, method = "GET", body = null, authNeeded = true) {
  const headers = { "Content-Type": "application/json" };

  if (authNeeded) {
    const token = getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  const options = { method, headers };
  if (body !== null) options.body = JSON.stringify(body);

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${url}`, options);
  } catch (networkError) {
    throw new Error("Impossible de contacter le serveur. Vérifie que l'API est démarrée.");
  }

  if (response.status === 401 || response.status === 403) {
    // 401 = pas connecté / token invalide, 403 = connecté mais rôle insuffisant
    if (response.status === 401) {
      clearToken();
      window.location.href = "login.html";
      return null;
    }
    // Pour un 403, on laisse l'appelant décider (ex: afficher "accès refusé")
  }

  if (!response.ok) {
    let message = `Erreur ${response.status}`;
    try {
      const errData = await response.json();
      // Ton back-end renvoie différents formats selon les routes :
      if (errData.error) {
        message = errData.error;
      } else if (errData.errors && errData.errors.length > 0) {
        // Format express-validator : { errors: [{ msg: "..." }] }
        message = errData.errors.map(e => e.msg).join(" · ");
      } else if (errData.message) {
        message = errData.message;
      }
    } catch (_) {}
    throw new Error(message);
  }

  if (response.status === 204) return true;

  return await response.json();
}

// ===== Authentification =====
async function login(email, motDePasse) {
  const data = await apiRequest("/auth/login", "POST", { email, mot_de_passe: motDePasse }, false);
  if (data && data.token) {
    setToken(data.token);
    // On garde aussi les infos de l'employé connecté (utile pour l'affichage)
    if (data.employe) {
      localStorage.setItem("ctld_user", JSON.stringify(data.employe));
    }
    return data;
  }
  throw new Error("Réponse inattendue du serveur.");
}

function getUtilisateurConnecte() {
  const raw = localStorage.getItem("ctld_user");
  return raw ? JSON.parse(raw) : null;
}

// ===== Employés =====
async function listerEmployes() {
  return apiRequest("/employes", "GET");
}

async function modifierEmploye(id, employe) {
  return apiRequest(`/employes/${id}`, "PUT", employe);
}

async function supprimerEmploye(id) {
  return apiRequest(`/employes/${id}`, "DELETE");
}

// Création d'un employé : ton back utilise /auth/register (plus complet)
async function creerEmploye(employe) {
  return apiRequest("/auth/register", "POST", employe, false);
}

// ===== Congés =====
async function listerMesConges() {
  return apiRequest("/conges/mine", "GET");
}

async function listerToutesLesDemandes(statut = null) {
  const query = statut ? `?statut=${encodeURIComponent(statut)}` : "";
  return apiRequest(`/conges${query}`, "GET");
}

async function creerDemandeConge(demande) {
  return apiRequest("/conges", "POST", demande);
}

async function validerConge(idDemande, decision, commentaire = "") {
  return apiRequest(`/conges/${idDemande}/valider`, "PATCH", {
    decision,
    commentaire_validation: commentaire
  });
}

async function annulerConge(idDemande) {
  return apiRequest(`/conges/${idDemande}/annuler`, "PATCH");
}

// ===== Mon profil =====
async function monProfil() {
  return apiRequest("/employes/me", "GET");
}

async function modifierMonPoste(poste) {
  return apiRequest("/employes/me", "PUT", { poste });
}

async function modifierMaPhoto(photoBase64) {
  return apiRequest("/employes/me", "PUT", { photo: photoBase64 });
}

// ===== Absences =====
async function listerMesAbsences() {
  return apiRequest("/absences/mine", "GET");
}

async function listerToutesLesAbsences(statut = null) {
  const query = statut ? `?statut=${encodeURIComponent(statut)}` : "";
  return apiRequest(`/absences${query}`, "GET");
}

async function declarerAbsence(absence) {
  return apiRequest("/absences", "POST", absence);
}

async function validerAbsence(idAbsence, decision, commentaire = "") {
  return apiRequest(`/absences/${idAbsence}/valider`, "PATCH", {
    decision,
    commentaire_validation: commentaire
  });
}

async function annulerAbsence(idAbsence) {
  return apiRequest(`/absences/${idAbsence}/annuler`, "PATCH");
}

async function ajouterJustificatifAbsence(idAbsence, justificatif) {
  return apiRequest(`/absences/${idAbsence}/justificatif`, "PUT", { justificatif });
}

// ===== Soldes de congés =====
// GET /soldes/mine renvoie TOUTES les années — le filtrage sur l'année
// en cours se fait donc côté front (voir conges.js)
async function listerMesSoldes() {
  return apiRequest("/soldes/mine", "GET");
}

// GET /soldes exige ?id_employe=X (un employé à la fois, réservé RH/Admin)
async function listerSoldeEmploye(idEmploye) {
  return apiRequest(`/soldes?id_employe=${idEmploye}`, "GET");
}