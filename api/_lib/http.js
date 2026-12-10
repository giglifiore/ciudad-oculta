
import { getAdmin } from "./firebase-admin.js";

export function send(res, status, body) {
  return res.status(status).json(body);
}

export function method(req, res, allowed) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader(
    "Access-Control-Allow-Methods",
    [...new Set([...allowed, "OPTIONS"])].join(", ")
  );
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Authorization, Content-Type"
  );
  res.setHeader("Access-Control-Max-Age", "86400");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return false;
  }

  if (!allowed.includes(req.method)) {
    send(res, 405, { error: "Método no permitido." });
    return false;
  }

  return true;
}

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
    console.error("ERROR FIREBASE ADMIN:", e.code, e.message);

    send(res, 401, {
      error: "Sesión inválida o vencida.",
      diagnostic: e.code || "UNKNOWN"
    });

    return null;
  }
}

export function cleanString(v, max = 40) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
