// Connects the pages to Supabase. All permission rules live in supabase/schema.sql.
const cfg=window.EDFS_CONFIG||{},linkError=new URLSearchParams(location.hash.slice(1)).get('error_description')
const sb=cfg.url&&cfg.key?window.supabase.createClient(cfg.url,cfg.key,document.currentScript?.dataset.workspace==='one'&&!location.hash.includes('access_token=')?{auth:{flowType:'pkce'}}:{}):null
const home=document.currentScript?.dataset.workspace==='one'?'https://edfs.in/account.html':location.origin+location.pathname,bucket='case-documents'
let recovering=false
sb?.auth.onAuthStateChange(event=>{if(event==='PASSWORD_RECOVERY'){recovering=true;setTimeout(()=>window.dispatchEvent(new Event('edfs-recovery')),0)}})
const check=({data,error})=>{if(error)throw Error(error.message||'Request failed. Check your details.');return data}
const rpc=async(name,p)=>check(await sb.rpc(name,p===undefined?undefined:{p}))
async function api(path,b={}){
if(!sb)throw Error('The website is being set up. Please check back soon.')
switch(path){
case 'state':return rpc('get_state')
case 'login':return check(await sb.auth.signInWithPassword({email:b.email.trim(),password:b.password}))
case 'register':{let r=check(await sb.auth.signUp({email:b.email.trim(),password:b.password,options:{emailRedirectTo:home}}));return {confirm:!r.session}}
case 'forgot':return check(await sb.auth.resetPasswordForEmail(b.email.trim(),{redirectTo:home}))
case 'newpass':if(b.password!==b.again)throw Error('The two passwords do not match.');check(await sb.auth.updateUser({password:b.password}));recovering=false;return {}
case 'logout':return check(await sb.auth.signOut({scope:'local'}))
case 'enquire':return rpc('submit_enquiry',b)
case 'update':return rpc('update_case',b)
case 'profile':return rpc('update_profile',b)
case 'save':return rpc('save_site',b)
case 'offers':return rpc('save_offers',b)
case 'users':return rpc('list_users',b)
case 'access':return rpc('set_user_access',b)
case 'documents':return {items:check(await sb.storage.from(bucket).list(String(b.id),{limit:100,sortBy:{column:'created_at',order:'asc'}}))}
case 'upload':{let {error}=await sb.storage.from(bucket).upload(b.id+'/'+crypto.randomUUID()+'.pdf',b.file,{contentType:'application/pdf'});if(error)throw Error('Upload failed. Use a PDF under 5 MB, at most ten per case.');return {}}
case 'download':return check(await sb.storage.from(bucket).download(b.name))}
throw Error('Unknown request')}

