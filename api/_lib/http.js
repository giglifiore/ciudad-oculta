
export async function requireUser(req, res) {
  const header = req.headers.authorization || "";

  if (!header.startsWith("Bearer ")) {
    send(res, 401, { error: "Debes iniciar sesión." });
    return null;
  }

  try {
    const admin = getAdmin();
    const token = header.slice(7);
    const decoded = await admin.auth().verifyIdToken(token);

    console.log("FIREBASE TOKEN VALIDADO:", decoded.uid);

    return {
      admin,
      uid: decoded.uid,
      db: admin.firestore()
    };

  } catch (e) {
    console.error("ERROR FIREBASE ADMIN:", e.code, e.message, e.stack);

    send(res, 401, {
      error: "Sesión inválida o vencida.",
      diagnostic: e.code || "UNKNOWN"
    });

    return null;
  }
}

