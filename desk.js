(()=>{
const main=document.querySelector('main'), modal=document.querySelector('dialog')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const brand='<strong>EDFS <i>One</i></strong>', stages=['New','Contacted','In progress','Documents pending','Under review','Submitted','Sanctioned','Disbursed','Policy issued','Completed','Closed'], groups=['To start','In progress','Finished']
const lane=c=>stages.indexOf(c.status)>=7?2:['New','Contacted'].includes(c.status)?0:1
const btn=(text,key,cls='')=>'<button type="button" class="'+cls+'" data-key="'+esc(key)+'">'+esc(text)+'</button>'
const field=(label,name,value='',type='text')=>'<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+(type==='date'?'':'required')+'></label>'
const choice=(label,name,values,v)=>'<label>'+label+'<select name="'+name+'">'+values.map(x=>'<option value="'+esc(x)+'" '+(x===v?'selected':'')+'>'+esc(x||'Unassigned')+'</option>').join('')+'</select></label>'
let data,user,rows,page='Overview',mode='login',factor,selected,filter=-1,busy=false
const portals={
 client:['Client','Track applications and share documents','M4 5h6l2 3h8v12H4z M8 13h8 M8 16h5','New to EDFS? Register below and confirm your email.'],
 employee:['Employee','Review assignments and update cases','M3 7h18v13H3z M8 7V4h8v3 M3 12h18 M10 12v2h4v-2','Use your approved work email. Contact your administrator for staff access.'],
 partner:['Business Partner','Submit referrals and check progress','M8 14l-1 1a4 4 0 0 0 6 6l4-4a4 4 0 0 0 0-6 M16 10l1-1a4 4 0 0 0-6-6L7 7a4 4 0 0 0 0 6 M9 15l6-6','Use your registered partner email. EDFS must approve partner access.'],
 admin:['Admin','Manage team access and assignments','M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8 11l3 3 5-5','For authorised EDFS administrators only.']
}
let portal=''
const mark='<a class="privacy" href="/privacy.html" target="_blank" rel="noopener">Privacy Policy</a><div class="mark"><img src="edfs-brand.png" alt="">'+brand+'</div>'
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+portals[k][2]+'"/></svg>'
const identities={google:'Google',azure:'Microsoft'}
let enabled={},checked=false
async function providers(){
const slot=document.querySelector('#social')
if(!slot||typeof fetch!=='function')return
try{
if(!checked){
const response=await fetch(new URL('/auth/v1/settings',cfg.url),{headers:{apikey:cfg.key},cache:'no-store',credentials:'omit',redirect:'error'})
if(!response.ok)return
enabled=(await response.json()).external||{}
checked=true
}
const names=Object.keys(identities).filter(k=>enabled[k]===true)
if(names.length&&slot.isConnected)slot.innerHTML=names.map(k=>btn('Continue with '+identities[k],'oauth-'+k,'social '+k)).join('')+'<small>or use email</small>'
}catch{ /* Email sign-in remains available offline. */ }
}
async function socialLogin(provider){
if(user||mode!=='login'||!portal||!Object.hasOwn(identities,provider)||enabled[provider]!==true)return
busy=true
const options={redirectTo:'https://edfs.in/account.html',queryParams:{prompt:'select_account'}}
if(provider==='azure')options.scopes='email'
try{
sessionStorage.setItem('edfs-entry',JSON.stringify({portal,time:Date.now()}))
const result=await sb.auth.signInWithOAuth({provider,options})
if(result.error||!result.data?.url)throw Error()
}catch{
busy=false
alert('Could not start sign-in. Please retry or use email.')
}
}
function restoreEntry(){
try{
const entry=JSON.parse(sessionStorage.getItem('edfs-entry'))
sessionStorage.removeItem('edfs-entry')
if(!entry||Date.now()-entry.time>600000||!Object.hasOwn(portals,entry.portal))return
const params=new URLSearchParams(location.search)
if(params.has('code')||params.has('error')||linkError)portal=entry.portal
if(params.has('error')||linkError){history.replaceState(null,'',location.pathname);alert('Sign-in was cancelled or unsuccessful. You can try again or use email.')}
}catch{}
}

function login(){
if(mode==='login'&&!portal){
main.innerHTML='<div class="login card gateway">'+mark+'<h1>Choose your portal</h1><p>Sign in with your EDFS One account. Your assigned role determines what you can access.</p><div class="doors">'+Object.entries(portals).map(([k,[name,desc]])=>'<button class="door '+k+'" data-key="portal-'+k+'">'+icon(k)+'<b>'+name+'</b><small>'+desc+'</small><span>Sign in →</span></button>').join('')+'</div><div class="line"><a href="/">← EDFS.in</a>'+btn('Register as a client','join')+'</div></div>'
return
}
const title={login:portals[portal]?.[0]+' sign in',register:'Create client account',forgot:'Reset password',newpass:'Choose a password',mfa:'Authenticator code'}[mode]
const hint=mode==='login'?portals[portal][3]:({register:'Register with your email to request services.',forgot:'Enter your email for a password reset link.',newpass:'Enter your new password twice.',mfa:'Enter the six-digit code from your authenticator app.'})[mode]
main.innerHTML='<div class="login card entry '+portal+'">'+mark+'<h1>'+title+'</h1><p>'+hint+'</p>'+(mode==='login'?'<div id="social"></div>':'')+'<form id="identity">'+(mode==='mfa'?field('Six-digit code','code'):(mode==='newpass'?'':field('Email','email','','email'))+(mode==='forgot'?'':field('Password','password','','password'))+(mode==='newpass'?field('Confirm password','again','','password'):''))+'<button class="red">'+(mode==='login'?'Sign in':'Continue')+'</button></form><div class="line">'+(mode==='login'?btn('Forgot password','forgot')+(portal==='client'?btn('Register','register'):'')+btn('← Change portal','choose'):btn('Cancel',['forgot','register'].includes(mode)?'back':'exit'))+'</div></div>' 
if(mode==='login')providers()
}
async function start(){
modal.close()

try{
if(!sb)throw Error('Connection unavailable')
const s=await sb.auth.getSession()
if(s.error)throw s.error
if(!s.data.session){user=null;mode='login';return login()}
const a=await sb.auth.mfa.getAuthenticatorAssuranceLevel()
if(a.error||!a.data)throw Error('Cannot verify session')
if(a.data.currentLevel!=='aal2'&&a.data.nextLevel==='aal2'){
const f=await sb.auth.mfa.listFactors()
factor=f.data?.totp?.find(x=>x.status==='verified')?.id
if(!factor)throw Error('Authenticator unavailable')
mode='mfa';return login()}
if(recovering){mode='newpass';return login()}
data=await api('state');user=data.user;if(user&&!user.admin&&!user.role)user.role='customer'
if(!user)throw Error('Workspace access unavailable')
const assigned=user.admin?'admin':user.role==='Partner'?'partner':user.role==='customer'?'client':'employee'
const mismatch=portal&&portal!==assigned
portal=''
rows=data.leads||[];render()
if(mismatch)document.querySelector('#area').insertAdjacentHTML('afterbegin','<p class="notice" role="status">Your account has '+portals[assigned][0]+' access. We opened your assigned workspace.</p>')
}catch(e){main.innerHTML='<div class="login card"><img src="edfs-brand.png" alt="">'+brand+'<p>'+esc(e.message)+'</p>'+btn('Retry','refresh')+btn('Sign out','exit')+'</div>'}
}
function render(){
const nav=['Overview','Task board','Reports']
if(user.admin)nav.push('Team')
main.innerHTML='<aside>'+brand+nav.map(x=>btn(x,x,x===page?'on':'')).join('')+'<footer><a href="https://edfs.in/">EDFS.in ↗</a>'+btn('Sign out','exit')+'</footer></aside><section><header><div><small>'+esc(user.admin?'ADMINISTRATION':user.role)+'</small><h1>'+page+'</h1></div>'+btn('↻ Refresh','refresh')+'</header><div id="area"></div></section>'
const area=document.querySelector('#area')
if(page==='Team'){area.innerHTML=btn('Manage access','users','red')+'<h2>Assignment directory</h2>'+data.staff.filter(x=>x.active).map(x=>'<p class="card">'+esc(x.email)+' · '+esc(x.role)+'<br>Open cases · '+rows.filter(c=>c.assignee===x.email&&lane(c)!==2).length+'</p>').join('');return}
if(page==='Reports'){area.innerHTML='<div class="card"><h2>Cases by stage · '+rows.length+'</h2>'+stages.map(x=>{let n=rows.filter(c=>c.status===x).length;return '<div class="line">'+x+'<b>'+n+'</b></div><progress value="'+n+'" max="'+(rows.length||1)+'"></progress>'}).join('')+'</div>';return}
const open=rows.filter(c=>lane(c)!==2)
area.innerHTML=(page==='Overview'?'<div class="hero"><h2>'+open.length+' open requests</h2><div class="line">'+(user.admin?open.filter(c=>!c.assignee).length+' awaiting assignment':user.role==='customer'?'Follow your requests and replies':'Review your assigned cases')+(['customer','Partner'].includes(user.role)?btn('+ New request','new','gold'):btn('Open task board →','Task board','gold'))+'</div></div>':'')+'<div class="grid stats">'+groups.map((x,i)=>'<button class="card" data-key="group'+i+'">'+x+'<b>'+rows.filter(c=>lane(c)===i).length+'</b></button>').join('')+'</div><div class="line"><h2>Case queue</h2>'+btn('All stages','all')+'</div><input aria-label="Search cases" placeholder="Search by client, service or reference" id="search"><div class="grid" id="board"></div>'
document.querySelector('#search').oninput=board;board()
}
function board(){
const q=document.querySelector('#search').value.toLowerCase()
document.querySelector('#board').innerHTML=groups.map((g,i)=>filter!==-1&&filter!==i?'':'<article><h2>'+g+'</h2>'+(rows.map((c,j)=>lane(c)===i&&[c.product,c.name,c.id].join(' ').toLowerCase().includes(q)?'<button class="card" data-key="case'+j+'"><small>'+esc(c.name||'Request #'+c.id)+'</small>'+esc(c.product)+'<br><em>'+esc(c.status)+'</em><small>'+esc(c.due?'Due '+c.due:user.admin?c.assignee||'Unassigned':'View details →')+'</small></button>':'').join('')||'<small>No matching cases</small>')+'</article>').join('')
}
function show(title,body,action){
modal.innerHTML='<header><h2>'+esc(title)+'</h2>'+btn('Close','close')+'</header><form id="caseform">'+body+(action?'<button class="red">'+action+'</button>':'')+'</form>';modal.showModal()
}
function detail(c){
selected=c
const finance=user.role==='Accounts'
const edit=user.admin||['Relationship','Credit'].includes(user.role)
show(c.product,'<small>'+esc(c.name||'Request #'+c.id)+' · '+esc(c.id)+'</small><em>'+esc(c.status)+'</em><p>'+esc([c.phone,c.city,c.message,c.checklist].filter(Boolean).join(' · '))+'</p>'+(!['Accounts','Partner'].includes(user.role)?btn('Documents','files')+'<div id="files"></div>':'')+(user.admin?choice('Assign employee','assignee',[...new Set(['',c.assignee||'',...data.staff.filter(x=>x.active&&['Credit','Relationship'].includes(x.role)).map(x=>x.email)])],c.assignee):'')+(edit?choice('Stage','status',stages,c.status)+field('Due date','due',c.due,'date')+'<label>Reply visible to client<textarea name="reply">'+esc(c.reply)+'</textarea></label>':'<p>'+esc(c.reply||'No update yet')+'</p>')+(edit?'<label>Internal notes<textarea name="notes" maxlength="2000">'+esc(c.notes)+'</textarea></label><label>Document checklist<textarea name="checklist" maxlength="1000">'+esc(c.checklist)+'</textarea></label>':'')+Object.entries({requested:'Requested',sanctioned:'Sanctioned',disbursed:'Disbursed',fee:'Expected fee',received:'Collected',cost:'Direct cost'}).map(([key,title],i)=>user.admin||(i<3?edit:finance)?'<label>'+title+' (₹)<input type="number" min="0" step="0.01" name="'+key+'" value="'+esc(c[key])+'"></label>':'').join(''),edit||finance?'Save changes':'')
}
document.addEventListener('click',async e=>{
const k=e.target.closest('button')?.dataset.key
if(!k||busy)return
if(k.startsWith('oauth-'))return socialLogin(k.slice(6))
if(!user){
if(k.startsWith('portal-')&&Object.hasOwn(portals,k.slice(7))){portal=k.slice(7);mode='login';return login()}
if(k==='join'){portal='client';mode='register';return login()}
if(k==='choose'||k==='back'){if(k==='choose')portal='';mode='login';return login()}
}
if(k==='users'&&user.admin){
show('Account access','<p>Employees must register and confirm their email first.</p><input aria-label="Find account" maxlength="200" placeholder="Name, phone or email" id="find">'+btn('Search accounts','lookup')+'<div id="people"></div>')
modal.querySelector('form').id='directory'
return}
if(k==='lookup'&&user.admin){
const box=document.querySelector('#people')
try{
const list=await api('users',{q:document.querySelector('#find').value})
box.innerHTML=list.map((u,i)=>'<article><b>'+esc(u.name||u.email)+'</b><small>'+esc(u.email)+' · '+esc(u.cases)+' cases</small>'+(u.email===user.email?'Your account':choice('Access','access',['customer','Relationship','Credit','Accounts','Partner','admin'],u.department||u.role)+choice('Account','enabled',['Active','Disabled'],u.active?'Active':'Disabled')+btn('Apply changes','apply'+i))+'</article>').join('')||'No matching accounts'
box.onclick=async ev=>{
const key=ev.target.dataset.key
if(!key?.startsWith('apply')||busy)return
const u=list[Number(key.slice(5))],row=ev.target.closest('article'),access=row.querySelector('[name=access]').value,active=row.querySelector('[name=enabled]').value==='Active'
if(!confirm('Set '+u.email+' to '+access+' ('+(active?'active':'disabled')+')?'))return
busy=true
try{await api('access',{id:u.id,access,active});await start()}catch(err){alert(err.message)}finally{busy=false}
}
}catch(err){alert(err.message)}
return}
if(k==='files'){
const id=selected.id
try{
const {items}=await api('documents',{id})
if(!modal.open||selected.id!==id)return
document.querySelector('#files').innerHTML=items.map((f,i)=>btn('PDF '+(i+1),'pdf'+i)).join('')+'<label>Add PDF · up to 5 MB<input type="file" id="doc" accept="application/pdf"></label>'
const box=document.querySelector('#files')
box.onclick=async event=>{
const key=event.target.dataset.key
if(!key?.startsWith('pdf'))return
const f=items[Number(key.slice(3))]
try{const blob=await api('download',{name:id+'/'+f.name}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}catch(err){alert(err.message)}
}
box.onchange=async event=>{
const file=event.target.files[0]
if(!file)return
if(file.type!=='application/pdf'||file.size>5242880)return alert('Choose a PDF up to 5 MB.')
event.target.disabled=true
try{await api('upload',{id,file});alert('PDF uploaded. Select Documents to refresh.')}catch(err){alert(err.message)}finally{event.target.disabled=false}
}
}catch(err){alert(err.message)}
return}
if(k==='close')return modal.close()
if(k==='exit'){{try{await api('logout')}catch{return alert('Sign out failed. Retry.')}return location.replace(location.pathname)}}
if(k==='refresh')return start()
if(['register','forgot'].includes(k)){mode=k;return login()}
if(k.startsWith('case'))return detail(rows[Number(k.slice(4))])
if(k==='new'){selected=null;return show('New request',choice('Service','product',data.site.products.map(p=>p[1]))+field('Name','name')+field('Mobile','phone','','tel')+field('City','city')+field('Requirement','message')+'<label><input  required type="checkbox" name="consent"> I agree to be contacted about this request.</label>','Send request')}
filter=k.startsWith('group')?Number(k.slice(-1)):-1
if(k!=='all'&&filter===-1)page=k
render()
})
document.addEventListener('submit',async e=>{
e.preventDefault();if(busy)return
busy=true
const b=Object.fromEntries(new FormData(e.target))
try{
if(e.target.id==='directory')return
if(e.target.id==='identity'){
if(mode==='mfa'){const r=await sb.auth.mfa.challengeAndVerify({factorId:factor,code:b.code});if(r.error)throw r.error}
else{const r=await api(mode,b);if(mode==='forgot'||r?.confirm)alert('Check your email for the next step.');if(mode==='newpass')return location.replace(location.pathname)}
}else if(selected){
{const payload={id:selected.id,version:selected.version,notes:selected.notes};if(!selected.version&&selected.version!==0)throw Error('Refresh before saving')
for(const key of ['requested','sanctioned','disbursed','fee','received','cost'])if(String(selected[key]??'')===b[key])delete b[key]
await api('update',{...payload,...b})}
}
else await api('enquire',{...b,language:'English',requested:''})
modal.close();filter=-1
await start()
}catch(err){alert(err.message||'Unable to save. Refresh and retry.')}finally{busy=false}
})
if(typeof sb!=='undefined'&&sb)sb.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(event==='SIGNED_IN'&&user&&session?.user.email!==user.email)) {modal.close();main.textContent='Session changed';location.replace(location.pathname)}})
window.addEventListener('edfs-recovery',start)
restoreEntry()
start()
})()
