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
    afficherAvatar(profil);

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

function afficherAvatar(profil) {
  const avatar = document.getElementById("profil-avatar");
  if (profil.photo) {
    avatar.innerHTML = `<img src="${profil.photo}" alt="" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">`;
  } else {
    const initiales = `${(profil.nom || "?")[0] || "?"}${(profil.prenom || "?")[0] || "?"}`.toUpperCase();
    avatar.textContent = initiales;
  }
}

// ===== Changer la photo de profil =====
document.getElementById("btn-changer-photo").addEventListener("click", () => {
  document.getElementById("profil-photo-input").click();
});

document.getElementById("profil-photo-input").addEventListener("change", async (e) => {
  const fichier = e.target.files[0];
  if (!fichier) return;

  if (!fichier.type.startsWith("image/")) {
    afficherErreur("Merci de choisir un fichier image.");
    return;
  }

  try {
    const photoBase64 = await redimensionnerEtEncoder(fichier, 300);
    await modifierMaPhoto(photoBase64);
    afficherAvatar({ photo: photoBase64 });
    afficherSucces("Photo de profil mise à jour.");
  } catch (err) {
    afficherErreur(err.message || "Impossible de mettre à jour la photo.");
  }
});

// Redimensionne l'image côté navigateur avant envoi, pour ne pas stocker
// des fichiers trop lourds en base de données.
function redimensionnerEtEncoder(fichier, tailleMax) {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader();
    lecteur.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const ratio = Math.min(tailleMax / img.width, tailleMax / img.height, 1);
        const largeur = img.width * ratio;
        const hauteur = img.height * ratio;

        const canvas = document.createElement("canvas");
        canvas.width = largeur;
        canvas.height = hauteur;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, largeur, hauteur);

        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => reject(new Error("Image invalide."));
      img.src = e.target.result;
    };
    lecteur.onerror = () => reject(new Error("Impossible de lire le fichier."));
    lecteur.readAsDataURL(fichier);
  });
}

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