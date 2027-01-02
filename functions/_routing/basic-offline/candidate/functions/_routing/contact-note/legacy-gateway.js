// Internal adapter; the control binding is not installed by this offline draft.
export async function runLegacyGateway({control,run,providerFetch}){
 let job,uncertain=false;
 try{
  job=await control.claimLegacy();
  const guardedFetch=async(url,options={})=>{
   if(new URL(url).origin!=='https://services.leadconnectorhq.com')throw Error('LEGACY_PROVIDER_NOT_ALLOWED');
   const write=!['GET','HEAD'].includes((options.method||'GET').toUpperCase());
   if(write)await control.guardLegacy(job);
   try{return await providerFetch(url,options);}catch(e){if(write)uncertain=true;throw e;}
  };
  const result=await run(guardedFetch);
  // A non-successful legacy job may have partially committed several external effects.
  await control.finishLegacy(job,{unknown:uncertain||!result.ok});return result;
 }catch{
  if(job)try{await control.finishLegacy(job,{unknown:true});}catch{}
  return Response.json({ok:false,error:'CRM_HANDOFF_HELD',crm_status:'unconfirmed',email_status:'not_verified_by_this_endpoint'},{status:503,headers:{'Cache-Control':'no-store'}});
 }
}
