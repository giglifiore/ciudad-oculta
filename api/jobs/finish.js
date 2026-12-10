import {method,requireUser,send} from "../_lib/http.js";

export default async function handler(req,res){
  if(!method(req,res,["POST"]))return;
  const ctx=await requireUser(req,res);if(!ctx)return;
  const {db,uid,admin}=ctx;
  const charRef=db.collection("characters").doc(uid),walletRef=db.collection("wallets").doc(uid);
  try{
    let result;
    await db.runTransaction(async tx=>{
      const cs=await tx.get(charRef);if(!cs.exists)throw new Error("No existe tu personaje.");
      const c=cs.data(),s=c.activeSession;if(!s)throw new Error("No tienes una jornada activa.");
      const sessionRef=db.collection("workSessions").doc(s.sessionId),ss=await tx.get(sessionRef);
      if(!ss.exists||ss.data().status!=="active")throw new Error("La jornada ya fue procesada o no existe.");
      const started=s.startedAt?.toMillis?s.startedAt.toMillis():Date.now();
      const elapsedMs=Math.max(0,Date.now()-started);
      const minutes=Math.floor(elapsedMs/60000);
      if(minutes<1)throw new Error("Debes trabajar al menos un minuto antes de cobrar.");
      const paidMinutes=Math.min(minutes,240);
      const amount=Math.round((s.hourlyRate*paidMinutes/60)*100)/100;
      const ws=await tx.get(walletRef);const oldBalance=ws.exists?Number(ws.data().balance||0):0;
      const newBalance=Math.round((oldBalance+amount)*100)/100;
      const xpGain=Math.max(1,Math.floor(paidMinutes/10));
      const newXp=(c.xp||0)+xpGain;
      const newLevel=Math.floor(newXp/100)+1;
      tx.set(walletRef,{balance:newBalance,updatedAt:admin.firestore.FieldValue.serverTimestamp()});
      tx.update(charRef,{activeSession:null,activeJobTitle:null,xp:newXp,level:newLevel});
      tx.update(sessionRef,{status:"completed",endedAt:admin.firestore.FieldValue.serverTimestamp(),minutes:paidMinutes,paid:amount,xpGain});
      const ledgerRef=db.collection("ledger").doc();
      tx.set(ledgerRef,{uid,characterId:uid,type:"job_payment",amount,balanceBefore:oldBalance,balanceAfter:newBalance,referenceId:s.sessionId,createdAt:admin.firestore.FieldValue.serverTimestamp()});
      const eventRef=db.collection("events").doc();
      tx.set(eventRef,{ownerUid:uid,type:"work_completed",title:"Jornada completada",description:`Trabajaste ${paidMinutes} minutos como ${s.jobTitle} y recibiste $${amount.toFixed(2)}.`,createdAt:admin.firestore.FieldValue.serverTimestamp(),visibility:"private"});
      result={amount,minutes:paidMinutes,balance:newBalance,xpGain};
    });
    return send(res,200,{ok:true,...result});
  }catch(e){return send(res,400,{error:e.message||"No se pudo finalizar la jornada."});}
}
