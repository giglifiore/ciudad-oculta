import {method,requireUser,send,cleanString} from "../_lib/http.js";
import {JOBS} from "../_lib/jobs.js";
export default async function handler(req,res){
  if(!method(req,res,["POST"]))return;
  const ctx=await requireUser(req,res);if(!ctx)return;
  const jobId=cleanString(req.body?.jobId,40),job=JOBS.find(j=>j.id===jobId);
  if(!job)return send(res,400,{error:"Trabajo no válido."});
  const {db,uid,admin}=ctx,ref=db.collection("characters").doc(uid);
  try{
    await db.runTransaction(async tx=>{
      const snap=await tx.get(ref);if(!snap.exists)throw new Error("Primero debes crear tu personaje.");
      const c=snap.data();if(c.activeSession)throw new Error("Ya tienes una jornada activa.");
      const sessionRef=db.collection("workSessions").doc();
      tx.update(ref,{activeSession:{sessionId:sessionRef.id,jobId:job.id,jobTitle:job.title,hourlyRate:job.hourlyRate,startedAt:admin.firestore.Timestamp.now()},activeJobTitle:job.title});
      tx.set(sessionRef,{uid,jobId:job.id,jobTitle:job.title,hourlyRate:job.hourlyRate,status:"active",startedAt:admin.firestore.FieldValue.serverTimestamp()});
      const eventRef=db.collection("events").doc();
      tx.set(eventRef,{ownerUid:uid,type:"work_started",title:"Jornada iniciada",description:`Comenzaste a trabajar como ${job.title}.`,createdAt:admin.firestore.FieldValue.serverTimestamp(),visibility:"private"});
    });
    return send(res,200,{ok:true,message:"Jornada iniciada."});
  }catch(e){return send(res,400,{error:e.message||"No se pudo iniciar la jornada."});}
}
