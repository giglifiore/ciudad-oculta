
import { method, requireUser, send } from "../_lib/http.js";
import { finishWork } from "../_lib/finish-work.js";

export default async function handler(req, res) {
  if (!method(req, res, ["GET"])) return;

  const ctx = await requireUser(req, res);
  if (!ctx) return;

  const { db, uid, admin } = ctx;

  try {
    // Si la jornada ya cumplió 4 horas, procesar el pago.
    const autoResult = await finishWork(ctx, { autoOnly: true });

    const playerSnap = await db.collection("players").doc(uid).get();

    if (!playerSnap.exists) {
      await db.collection("players").doc(uid).set({
        uid,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        status: "active"
      });
    }

    const charSnap = await db.collection("characters").doc(uid).get();

    if (!charSnap.exists) {
      return send(res, 200, {
        character: null,
        wallet: { balance: 0 },
        autoCompleted: autoResult.completed
      });
    }

    const walletSnap = await db.collection("wallets").doc(uid).get();
    const c = charSnap.data();

    const active = c.activeSession || null;

    return send(res, 200, {
      character: {
        ...c,
        activeSession: active ? {
          ...active,
          startedAtMs: active.startedAt?.toMillis
            ? active.startedAt.toMillis()
            : null,
          endsAtMs: active.endsAt?.toMillis
            ? active.endsAt.toMillis()
            : null
        } : null
      },
      wallet: walletSnap.exists
        ? walletSnap.data()
        : { balance: 0 },
      autoCompleted: autoResult.completed
    });

  } catch (e) {
    console.error("ERROR PLAYER ME:", e);

    return send(res, 500, {
      error: e.message || "No se pudo cargar el personaje."
    });
  }
}
