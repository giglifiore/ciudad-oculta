import {method,requireUser,send} from "../_lib/http.js";

export default async function handler(req,res){
  if(!method(req,res,["GET"])) return;
  const ctx=await requireUser(req,res); if(!ctx)return;
  const {db,uid}=ctx;
  const playerSnap=await db.collection("players").doc(uid).get();
  if(!playerSnap.exists) await db.collection("players").doc(uid).set({uid,createdAt:ctx.admin.firestore.FieldValue.serverTimestamp(),status:"active"});
  const charSnap=await db.collection("characters").doc(uid).get();
  if(!charSnap.exists) return send(res,200,{character:null,wallet:{balance:0}});
  const walletSnap=await db.collection("wallets").doc(uid).get();
  const c=charSnap.data();
  return send(res, 200, {
  character: {
    ...c,
    activeSession: c.activeSession || null
  },
  wallet: walletSnap.exists
    ? walletSnap.data()
    : { balance: 0 }
});
}
