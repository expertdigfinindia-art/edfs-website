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
const employee=()=>!!user&&(user.admin||['Credit','Relationship','Accounts'].includes(user.role))
const accounting=()=>user.role==='Accounts'
const money=n=>Number(n).toLocaleString('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2})
const dayIST=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(new Date())
const displayDay=d=>d?new Date(d+'T00:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'No date'
const active=c=>lane(c)!==2
const balance=c=>Math.max(0,Number(c.fee||0)-Number(c.received||0))
const service=c=>{
 const team=c.team||data.site?.products?.find(p=>p[1]===c.product)?.[0]||''
 if(/valuat|due diligence/i.test(c.product))return 'Valuation'
 if(/insurance/i.test(team))return 'Insurance'
 if(/consult|tax|compliance/i.test(team))return 'Consultancy'
 if(/loan|funding|^business$/i.test(team))return 'Funding'
 return 'Other'
}
const symbols={
 tasks:'M9 5h12M9 12h12M9 19h12M2 5l2 2 2-4M2 12l2 2 2-4M2 19l2 2 2-4',
 client:'M3 21v-2a7 6 0 0 1 14 0v2M10 3a4 4 0 1 0 .01 0M17 4q6 4 0 8M19 15q3 1 3 6',
 docs:'M3 6h7l2 3h9v11H3z M8 15h8M12 12v6',
 date:'M3 5h18v16H3zM7 3v4M17 3v4M3 10h18M8 15h2M14 15h2',
 bank:'M2 9l10-6 10 6H2M5 12v6M12 12v6M19 12v6M2 21h20',
 notes:'M5 3h10l4 4v14H5zM14 3v6h5M9 13h6M9 17h4',
 chart:'M3 20h18M5 16v-4M11 16V9M17 16V5M3 9l6-5',
 cover:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-5',
 calc:'M4 2h16v20H4zM8 6h8M8 11h1M15 11h1M8 16h1M15 16h1',
 fees:'M5 4h14M5 9h14M7 4h4a5 5 0 0 1 0 10H7l8 7'
}
const glyph=id=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+symbols[id]+'"/></svg>'
const toolsForRole=()=>[
 ['Task board','tasks','Move cases through stages'],
 ...(!accounting()?[
 ['Clients','client','Contact details and cases'],
 ['Case files','docs','PDFs and document requests'],
 ['Calendar','date','Follow-ups and renewals'],
 ['Funding','bank','Loan and lender details'],
 ['Consultancy','notes','Business and tax work'],
 ['Valuation','chart','Valuation and due diligence'],
 ['Insurance','cover','Policies and renewals']]:[]),
 ...(user.admin||accounting()?[['Collections','fees','Fees, receipts and costs']]:[]),
 ['Calculators','calc','EMI and debt coverage'],
 ['Reports','chart','Progress by stage']
]
let hubFilter='All',hubQuery=''
function hubReset(){hubFilter='All';hubQuery=''}
function schedule(){
 return rows.flatMap((c,i)=>[active(c)&&c.due?{i,date:c.due,kind:'Follow-up'}:null,c.renewal&&c.status!=='Closed'?{i,date:c.renewal,kind:'Renewal'}:null].filter(Boolean)).sort((a,b)=>a.date.localeCompare(b.date))
}
function hubHome(area){
 const day=dayIST(),events=schedule(),late=events.filter(e=>e.date<day),today=events.filter(e=>e.date===day)
 const due=rows.filter(c=>balance(c)>0),sum=(key)=>rows.reduce((n,c)=>n+Number(c[key]||0),0)
 const metrics=accounting()?[['Expected fees',money(sum('fee')),'Collections'],['Received',money(sum('received')),'Collections'],['Outstanding',money(due.reduce((n,c)=>n+balance(c),0)),'Outstanding']]:[['Open cases',rows.filter(active).length,'Open'],['Due today',today.length,'Today'],['Overdue',late.length,'Overdue'],[user.admin?'Unassigned':'Awaiting files',rows.filter(c=>active(c)&&(user.admin?!c.assignee:c.status==='Documents pending')).length,user.admin?'Unassigned':'Awaiting files']]
 const queue=accounting()?rows.map((c,i)=>({i,amount:balance(c)})).filter(e=>e.amount).sort((a,b)=>b.amount-a.amount):events
 area.innerHTML='<div class="work"><div class="pulse"><div class="line"><div><small>'+displayDay(day)+' · IST</small><h2>'+esc(user.admin?'All teams':accounting()?'Accounts desk':'My assignments')+'</h2></div>'+btn(accounting()?'Review collections →':'Open task board →',accounting()?'Collections':'Task board','gold')+'</div><div class="metrics">'+metrics.map(([label,val,key])=>'<button data-key="hub:'+key+'">'+label+'<b>'+val+'</b></button>').join('')+'</div></div><div class="split"><div><h2>Applications</h2><div class="launcher">'+toolsForRole().map(([title,id,hint])=>'<button class="app" data-key="'+title+'">'+glyph(id)+'<span>'+title+'<small>'+hint+'</small></span></button>').join('')+'</div></div><div class="priority"><h2>'+(accounting()?'Outstanding fees':'Next actions')+'</h2>'+queue.slice(0,5).map(e=>eventRow(e,day)).join('')+(!queue.length?'<p>'+(accounting()?'No unpaid balances.':'No follow-ups or renewals scheduled. Set dates inside a case.')+'</p>':'')+btn(accounting()?'All collections →':'View calendar →',accounting()?'Collections':'Calendar')+'</div></div></div>'
}
function eventRow(e,day){
 const c=rows[e.i]
 return '<button class="event" data-key="case'+e.i+'"><small class="'+(e.date<day?'late':'')+'">'+(e.date?e.kind+' · '+displayDay(e.date):money(e.amount))+'</small>'+esc(c.name||'Case #'+c.id)+'<small>'+esc(c.product)+'</small></button>'
}
function hubList(area){
 const isCal=page==='Calendar',isMoney=page==='Collections',day=dayIST()
 const filters=isCal?['All','Today','Overdue','Upcoming','Renewals']:isMoney?['All','Outstanding','Settled']:['All','Open','Awaiting files','Finished',...(user.admin?['Unassigned']:[])]
 if(!filters.includes(hubFilter))hubFilter='All'
 area.innerHTML='<div class="work"><div class="line">'+btn('← Applications','Applications')+'<small>'+(isCal?'Dates in IST':user.admin?'All cases':isMoney?'Financial records':'Assigned cases')+'</small></div><input id="findCase" type="search" aria-label="Search workspace" placeholder="Search by reference, service'+(isMoney?' or lender':', contact or lender')+'" value="'+esc(hubQuery)+'"><div class="chips">'+filters.map(f=>btn(f,'hub:'+f,f===hubFilter?'red':'')).join('')+'</div><div id="matches"></div></div>'
 const input=document.querySelector('#findCase')
 function matches(){
 const q=hubQuery.trim().toLowerCase()
 const results=(isCal?schedule():rows.map((c,i)=>({i}))).filter(e=>{
 const c=rows[e.i]
 if(![c.id,c.name,c.phone,c.owner,c.product,c.provider,c.assignee,c.city].join(' ').toLowerCase().includes(q))return false
 if(!isCal&&!isMoney&&!['Clients','Case files'].includes(page)&&service(c)!==page)return false
 return ({All:true,Open:active(c),'Awaiting files':c.status==='Documents pending',Finished:!active(c),Unassigned:active(c)&&!c.assignee,Today:e.date===day,Overdue:e.date<day,Upcoming:e.date>day,Renewals:e.kind==='Renewal',Outstanding:balance(c)>0,Settled:Number(c.fee)>0&&balance(c)===0})[hubFilter]
 })
 document.querySelector('#matches').innerHTML='<small>'+results.length+(isCal?' scheduled action':' case')+(results.length===1?'':'s')+'</small>'+results.map(e=>{
 const c=rows[e.i]
 if(isCal)return eventRow(e,day)
 const sub=isMoney?'Fee '+money(c.fee||0)+' · Received '+money(c.received||0)+' · Balance '+money(balance(c)):page==='Case files'?c.checklist||'No checklist yet':page==='Clients'?[c.phone,c.city,c.owner].filter(Boolean).join(' · '):[c.provider,c.assignee,c.due&&'Due '+displayDay(c.due)].filter(Boolean).join(' · ')
 return '<div class="record"><div><small>#'+esc(c.id)+' · '+esc(c.status)+'</small><b>'+esc([c.name,c.product].filter(Boolean).join(' · '))+'</b><small>'+esc(sub)+'</small></div><div class="chips">'+(page==='Clients'&&/^\d{10}$/.test(c.phone)?'<a href="tel:+91'+c.phone+'">Call</a>':'')+btn(page==='Case files'?'Open files':'Open case', (page==='Case files'?'docs:':'case')+e.i)+'</div></div>'
 }).join('')+(!results.length?'<p>No matches. Try another filter or search.</p>':'')
 }
 input.oninput=()=>{hubQuery=input.value;matches()};matches()
}
function emi(p,r,n){const m=r/1200;return m?p*m/(-Math.expm1(-n*Math.log1p(m))):p/n}
function calculators(area){
 area.innerHTML='<div class="work">'+btn('← Applications','Applications')+'<div class="calcgrid">'+[
 ['Loan instalment',['Principal (₹)','Annual rate (%)','Months'],[1000000,10,60]],
 ['Debt service coverage',['Cash available for debt service (₹)','Principal due (₹)','Interest due (₹)'],[1500000,800000,200000]]
 ].map(([title,fields,defaults],i)=>'<div class="card"><h2>'+title+'</h2>'+fields.map((l,j)=>field(l,'val'+i+j,defaults[j],'number')).join('')+'<output aria-live="polite"></output><small>'+(i?'Use amounts for the same period. DSCR = available cash ÷ principal and interest due.':'Monthly reducing balance at a fixed rate, excluding fees. Estimates only.')+'</small></div>').join('')+'</div></div>'
 area.querySelectorAll('.calcgrid .card').forEach((box,i)=>{
 const nums=Array.from(box.querySelectorAll('input'))
 const refresh=()=>{const [a,b,c]=nums.map(n=>n.valueAsNumber)
 box.querySelector('output').textContent=![a,b,c].every(x=>Number.isFinite(x)&&x>=0)||(!i&&(!a||!Number.isInteger(c)||c<1||c>1200))||(i&&!b&&!c)?'Check amounts and term':i?'DSCR '+(a/(b+c)).toFixed(2)+'×':'Monthly EMI '+money(emi(a,b,c))}
 nums.forEach(n=>{n.min='0';n.step='any';n.oninput=refresh});refresh()
 })
}

function render(){
if(employee()&&page==='Overview'&&!user.admin)page='Applications'
if(!employee()&&!['Overview','Task board','Reports'].includes(page))page='Overview'
if(!user.admin&&page==='Team')page='Applications'

const nav=employee()?[...(user.admin?['Overview']:[]),'Applications','Task board',...(accounting()?['Collections']:['Clients','Case files','Calendar']),'Reports']:['Overview','Task board','Reports']
if(user.admin)nav.push('Team')
main.innerHTML='<aside>'+brand+nav.map(x=>btn(x,x,x===page?'on':'')).join('')+'<footer><a href="https://edfs.in/">EDFS.in ↗</a>'+btn('Sign out','exit')+'</footer></aside><section><header><div><small>'+esc(user.admin?'ADMINISTRATION':employee()?'EMPLOYEE  /  '+user.role:user.role)+'</small><h1>'+page+'</h1></div>'+btn('↻ Refresh','refresh')+'</header><div id="area"></div></section>'
const area=document.querySelector('#area')
if(employee()){
 if(page==='Applications')return hubHome(area)
 if(page==='Calculators')return calculators(area)
 if(!['Overview','Team','Task board','Reports'].includes(page)&&toolsForRole().some(t=>t[0]===page))return hubList(area)
}
if(page==='Team'&&user.admin){area.innerHTML=btn('Manage access','users','red')+'<h2>Assignment directory</h2>'+data.staff.filter(x=>x.active).map(x=>'<p class="card">'+esc(x.email)+' · '+esc(x.role)+'<br>Open cases · '+rows.filter(c=>c.assignee===x.email&&lane(c)!==2).length+'</p>').join('');return}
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
show(c.product,'<small>'+esc(c.name||'Request #'+c.id)+' · '+esc(c.id)+'</small><em>'+esc(c.status)+'</em><p>'+esc([c.phone,c.city,c.message,c.checklist].filter(Boolean).join(' · '))+'</p>'+(!['Accounts','Partner'].includes(user.role)?btn('Documents','files')+'<div id="files"></div>':'')+(user.admin?choice('Assign employee','assignee',[...new Set(['',c.assignee||'',...data.staff.filter(x=>x.active&&['Credit','Relationship'].includes(x.role)).map(x=>x.email)])],c.assignee):'')+(edit?choice('Stage','status',stages,c.status)+field('Follow-up date','due',c.due,'date')+field('Renewal date','renewal',c.renewal,'date')+'<label>Lender or insurer<input name="provider" maxlength="150" value="'+esc(c.provider)+'"></label>'+'<label>Reply visible to client<textarea name="reply">'+esc(c.reply)+'</textarea></label>':'<p>'+esc(c.reply||'No update yet')+'</p>')+(edit?'<label>Internal notes<textarea name="notes" maxlength="2000">'+esc(c.notes)+'</textarea></label><label>Document checklist<textarea name="checklist" maxlength="1000">'+esc(c.checklist)+'</textarea></label>':'')+Object.entries({requested:'Requested',sanctioned:'Sanctioned',disbursed:'Disbursed',fee:'Expected fee',received:'Collected',cost:'Direct cost'}).map(([key,title],i)=>user.admin||(i<3?edit:finance)?'<label>'+title+' (₹)<input type="number" min="0" step="0.01" name="'+key+'" value="'+esc(c[key])+'"></label>':'').join(''),edit||finance?'Save changes':'')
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
if(employee()&&k.startsWith('hub:')){
 hubFilter=k.slice(4)
 if(hubFilter==='Open'&&page==='Applications')page='Clients'
 else if(['Today','Overdue'].includes(hubFilter))page='Calendar'
 else if(page==='Applications')page=['Collections','Outstanding'].includes(hubFilter)?'Collections':'Clients'
 if(hubFilter==='Collections')hubFilter='All'
 return render()
}
if(employee()&&k.startsWith('docs:')&&!accounting()){
 const record=rows[Number(k.slice(5))]
 if(!record)return
 detail(record)
 return loadDocuments()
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
if(k==='files')return loadDocuments()
async function loadDocuments(){
if(!selected||['Partner','Accounts'].includes(user.role))return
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
if(!['Overview','Task board','Team','Reports','Applications','all','group0','group1','group2',...(employee()?toolsForRole().map(t=>t[0]):[])].includes(k))return
hubReset()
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
