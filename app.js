const $=s=>document.querySelector(s),main=$('main'),d=$('dialog'),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),btn=(a,t,c='')=>`<button type=button data-act="${esc(a)}" class="${c}">${esc(t)}</button>`,opts=(arr,v)=>arr.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('')
let site,user,leads,timer,offers,staff
function notify(t){$('#notice').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('#notice').textContent='',4000)}
function modal(title,html){d.innerHTML=`<div class=row><h3>${title}</h3>${btn('close','Close')}</div>${html}<p role=alert></p>`;if(!d.open)d.showModal();d.scrollTop=0}
async function load(view='home'){
;({site,user,leads,offers,staff}=await api('state'))
if(!user&&(await sb.auth.getSession()).data.session){await api('logout');notify('You are signed out. This account may be switched off.')}
$('nav').innerHTML=btn('home','Home')+btn('browse','Services')+btn('about','About us')+(user?btn('desk',user.admin||user.role?'Workspace':'My enquiries','primary')+btn('profile','Profile')+btn('logout','Sign out'):btn('login','Sign in','primary'))
$('footer').innerHTML=`Expert Digital Financial Services · ${esc(site.contact)}<p>This site collects enquiries. Lenders and insurers decide eligibility, pricing and approval. Never share passwords, OTPs or bank credentials.</p>`
if(view==='desk'&&user)return desk()
main.innerHTML=`<section class="wrap hero"><div><div class=tag>EXPERT DIGITAL  /  BHUBANESWAR</div><h1>${esc(site.headline)}</h1><p>${esc(site.intro)}</p>${btn('ask','Request a callback  →','mint')}</div>
<article><h3>Get expert guidance</h3><p>Tell us what you need and explore finance and consultancy options with our team.</p><form id=quick><label>Full name<input name=name required maxlength=80></label><label>Indian mobile number<input name=phone type=tel required pattern="[6-9][0-9]{9}" maxlength=10></label><label>City<input name=city required maxlength=80></label><label>Service<select name=product>${opts(site.products.map(p=>p[1]),'')}</select></label><input type=hidden name=message value=""><label><input type=checkbox name=consent required> I agree that Expert Digital Financial Services may store these details and contact me about this enquiry.</label><button class=primary>Request a callback</button></form><details><summary>Estimate your loan EMI</summary><h3>Loan EMI calculator</h3>${[['Loan amount',50000,10000000,50000,1000000],['Annual interest',1,30,.1,10],['Loan tenure',1,30,1,5]].map(([name,min,max,step,val])=>`<label><span class=row>${name}<output></output></span><input type=range min=${min} max=${max} step=${step} value=${val}></label>`).join('')}<div class="result row"></div><small>Illustrative estimate only. Fees excluded.</small></details></article></section>
<section class=wrap id=products><div class=row><h2>Explore services</h2><div class=row id=tabs></div></div><div class=grid></div><div id=compare></div><article><h3>How does it work?</h3><p>Choose a service and leave your number. Our team will call to understand your needs and explain the options and documents involved.</p>${user?'':btn('register','Create an account to track enquiries')}</article></section>`
$('.hero').oninput=emi;emi();cards(0);compare();window.scrollTo(0,0)}
function emi(){
let money=n=>'₹'+Math.round(n).toLocaleString('en-IN'),[p,r,y]=Array.from(document.querySelectorAll('input[type=range]'),i=>+i.value)
document.querySelectorAll('output').forEach((o,i)=>o.textContent=[money(p),r+'%',y+' yr'][i])
let m=r/1200,e=p*m/(1-(1+m)**(-12*y))
$('.result').innerHTML=`<div>Monthly EMI<strong>${money(e)}</strong></div><div>Total interest<br><b>${money(e*y*12-p)}</b></div>`}
function cards(i){
let cats=['All',...new Set(site.products.map(p=>p[0]))]
$('#tabs').innerHTML=cats.map((c,j)=>btn('cat'+j,c,i===j?'active':'')).join('')
$('.grid').innerHTML=site.products.map(([c,n,t],j)=>i&&c!==cats[i]?'':`<article><b>${esc(c)}</b><h3>${esc(n)}</h3><p>${esc(t)}</p>${btn('ask'+j,'Enquire now →')}</article>`).join('')}
const field=(label,k,v='',attr='required')=>`<label>${label}<input name="${k}" value="${esc(v)}" ${attr}></label>`,area=(label,k,v='',attr='')=>`<label>${label}<textarea name="${k}" ${attr}>${esc(v)}</textarea></label>`,submit=t=>`<button class=primary>${t}</button>`
const me=k=>user&&!user.admin&&!user.role?user[k]:''
function ask(i){modal('Request a callback',`<form id=enquire><label>Callback language · भाषा · ଭାଷା<select name=language id=lang><option>English</option><option value=Hindi>हिन्दी</option><option value=Odia>ଓଡ଼ିଆ</option></select></label><p id=guide></p><label>Service<select name=product>${opts(site.products.map(p=>p[1]),site.products[i]?.[1])}</select></label><div id=amount></div>${field('Full name','name',me('name'),'required maxlength=80')}${field('Indian mobile number','phone',me('phone'),'type=tel required pattern="[6-9][0-9]{9}" maxlength=10')}${field('City','city',me('city'),'required maxlength=80')}${area('What do you need? (optional)','message','','maxlength=500 placeholder="Please omit sensitive information"')}${user?'':btn('login','Sign in first to track replies')}<label><input type=checkbox name=consent required> I agree that Expert Digital Financial Services may store these details and contact me about this enquiry.</label>${submit('Send enquiry')}</form>`)}
function desk(){if(user.admin||user.role)return workspace();
main.innerHTML=`<section class=wrap><div class=row><h2>My enquiries (${leads.length})</h2>${btn('ask','New enquiry','primary')}</div><p>${esc(user.email)} · Times shown in IST</p><article>${leads.map(l=>`<details><summary>#${l.id} · ${esc(l.product)} · ${esc(l.status)}</summary><small>${new Date(l.created.replace(' ','T')+'Z').toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})}</small><p>${esc(l.message)}</p>${btn('docs'+l.id,'Documents')}<br><b>Documents requested</b><p>${esc(l.checklist||"None yet")}</p><b>Team reply</b><p>${esc(l.reply||'Awaiting follow-up')}</p></details>`).join('')||'No enquiries yet.'}</article></section>`;window.scrollTo(0,0)}
const rupee=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2}),today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10)
const stages=['New','Contacted','In progress','Documents pending','Under review','Submitted','Sanctioned','Disbursed','Policy issued','Completed','Closed']
const moneyKeys={requested:'Loan requested',sanctioned:'Sanctioned',disbursed:'Disbursed',fee:'Expected fee or commission',received:'Collected',cost:'Direct cost'}
const num=(t,k,v='')=>field(t+' (₹)',k,v,'type=number min=0 max=10000000000000 step=0.01')
function amount(){let p=site.products.find(p=>p[1]===$('#enquire [name=product]').value)
$('#amount').innerHTML=['Loans','Business'].includes(p?.[0])?field('Loan amount in ₹ (optional)','requested','','type=number min=1 max=999999999999'):'<small>Briefly describe your requirement below. Do not enter PAN, Aadhaar or tax account credentials.</small>'}
const headings=['Bank / NBFC','Loan product','Annual rate %','Maximum years','Min. monthly income ₹','Max. EMI / income %','Fees','Security','Documents']
const table=(cols,rows)=>`<div class=scroll><table><thead><tr>${cols.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
function compare(){
if(!offers.length)return
$('#compare').innerHTML=`<article><h2>Compare loan options</h2><p>Adjust the EMI calculator above to set your loan amount and term. Each row uses the lender rate shown below.</p><div class=cols>${num('Monthly income','income') }${num('Existing monthly EMIs','existing',0)}</div><div id=results></div><small>Indicative screening against entered criteria only. Income stays in this browser. Confirm terms with the lender.</small></article>`
function calc(){
let [p,,y]=Array.from(document.querySelectorAll('input[type=range]'),e=>+e.value),income=+$('[name=income]').value,debt=+$('[name=existing]').value
$('#results').innerHTML=table([...headings,'EMI','Screening'],offers.map(o=>{
let r=o[2]/1200,m=r?p*r/(1-(1+r)**(-12*y)):p/(12*y)
return [...o,rupee(m),y>+o[3]?'Term too long':income<=0||debt<0?'Enter income and EMIs':income>=+o[4]&&(debt+m)*100<=income*o[5]?'Within criteria':'Outside criteria']}))}
$('#compare').oninput=calc;$('.hero').oninput=()=>{emi();calc()};calc()}
function offerRow(r=[]){return `<fieldset><div class=cols>${headings.map((h,i)=>field(h,'col'+i,r[i],i>=2&&i<=5?'required type=number min=0 step=any':'required maxlength=300')).join('')}</div>${btn('remove','Remove')}</fieldset>`}
let docItems=[]
async function docs(id){
let {items}=await api('documents',{id});docItems=items.map(i=>id+'/'+i.name)
modal('Case #'+id+' · Documents',`<p>PDF files only, up to 5 MB each and ten per case. Only you and the staff handling this case can open them. Never upload passwords, PINs or OTPs.</p>${items.map((i,n)=>btn('pdf'+n,'Download '+(n+1)+' · '+new Date(i.created_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}))).join(' ')}<label>Attach a PDF<input type=file accept="application/pdf" id=pdf></label>`)
$('#pdf').onchange=async e=>{
let file=e.target.files[0],say=t=>$('dialog [role=alert]').textContent=t;if(!file)return
if(file.size>5242880||await file.slice(0,5).text()!=='%PDF-')return say('Choose a PDF under 5 MB.')
e.target.disabled=true;say('Uploading…')
try{await api('upload',{id,file});await docs(id);say('Document saved.')}catch(err){say(err.message);e.target.disabled=false}}}
async function download(a){
let name=docItems[+a.slice(3)],blob=await api('download',{name})
let link=document.createElement('a');link.download='Case-'+name.split('/')[0]+'-document-'+(+a.slice(3)+1)+'.pdf';link.href=URL.createObjectURL(blob);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)}
function language(){
let lang=$('#lang').value,hi=lang==='Hindi',od=lang==='Odia'
$('#guide').textContent=hi?'सेवा चुनें और अपना नाम, मोबाइल नंबर और शहर भरें। हमारी टीम आपको कॉल करेगी।':od?'ସେବା ବାଛନ୍ତୁ ଏବଂ ଆପଣଙ୍କ ନାମ, ମୋବାଇଲ୍ ନମ୍ବର ଓ ସହର ଲେଖନ୍ତୁ। ଆମ ଟିମ୍ ଆପଣଙ୍କୁ ଫୋନ୍ କରିବ।':'Choose a service and enter your contact details.'
let labels=hi?['सेवा','पूरा नाम','मोबाइल नंबर','शहर','आपकी आवश्यकता','कॉल का अनुरोध भेजें']:od?['ସେବା','ପୂରା ନାମ','ମୋବାଇଲ୍ ନମ୍ବର','ସହର','ଆପଣଙ୍କ ଆବଶ୍ୟକତା','ଅନୁରୋଧ ପଠାନ୍ତୁ']:['Service','Full name','Indian mobile number','City','What do you need?','Send enquiry']
;['product','name','phone','city','message'].forEach((k,i)=>$('#enquire [name='+k+']').parentElement.firstChild.textContent=labels[i])
$('#enquire .primary').textContent=labels[5]}

function extra(a,el){
if(a.startsWith('docs')){docs(+a.slice(4)).catch(e=>notify(e.message));return true}
if(a.startsWith('pdf')){download(a).catch(e=>notify(e.message));return true}
if(a==='lenders')main.innerHTML=`<section class=wrap><article><h2>Loan comparison settings</h2><p>Publish only verified terms. Remove all rows to hide comparison.</p><form id=offers><div id=rows>${offers.map(offerRow).join('')}</div>${btn('addrow','Add lender')} ${submit('Publish terms')}</form></article></section>`
else if(a==='access')saveAccess(el)
else if(a==='addrow')$('#rows').insertAdjacentHTML('beforeend',offerRow())
else if(a==='users')users().catch(e=>notify(e.message))
else if(a==='profile')profile()
else if(a==='report')report()
else if(a==='cases')workspace()
else if(a==='due'){$('#queue').value='Action due';filterCases()}
else return false
return true}
const done=l=>['Closed','Completed','Disbursed','Policy issued'].includes(l.status)
const due=l=>(l.due&&!done(l)&&l.due<=today())||(l.renewal&&l.renewal<=today())
function workspaceHeader(title){return `<section class=wrap><div class="row band"><div><small>${esc(user.role||'Administrator')} · ${esc(user.email)}</small><h2>${title}</h2></div><div class=row>${btn('cases','Cases')}${user.admin||user.role==='Accounts'?btn('report','Reports'):''}${user.admin?btn('edit','Services')+btn('lenders','Lenders')+btn('users','Users'):''}</div></div>`}
const access=['customer','Relationship','Credit','Accounts','Partner','admin'],accessName={customer:'Customer',Relationship:'Employee: Relationship',Credit:'Employee: Credit',Accounts:'Employee: Accounts',Partner:'Employee: Partner',admin:'Administrator'}
async function users(q=''){
let list=await api('users',{q})
main.innerHTML=workspaceHeader('Users and access')+`<article><h3>Adding an employee</h3><p>Ask them to create an account on this website and confirm their email. Then find them here and choose their access.</p><form id=find><div class=cols>${field('Search by name, email or phone','q',q,'maxlength=200')}</div>${submit('Search')}</form><div class=scroll><table><thead><tr><th>User</th><th>Cases</th><th>Access</th><th>Account</th><th></th></tr></thead><tbody>${list.map(u=>`<tr><td>${esc(u.name||'No name yet')}<br><small>${esc(u.email)}</small></td><td>${u.cases}</td>${u.email===user.email?'<td>Administrator</td><td>This is you</td><td></td>':`<td><select aria-label="Access">${access.map(v=>`<option value="${v}" ${v===(u.department||u.role)?'selected':''}>${accessName[v]}</option>`).join('')}</select></td><td><select aria-label="Account"><option value=true>Active</option><option value=false ${u.active?'':'selected'}>Switched off</option></select></td><td><button type=button data-act="access" data-user="${u.id}">Save</button></td>`}</tr>`).join('')||'<tr><td colspan=5>No users found.</td></tr>'}</tbody></table></div><small>Shows up to 200 users. Switched-off users lose access immediately. Their cases stay assigned until you change them.</small></article></section>`;window.scrollTo(0,0)}
async function saveAccess(el){
let [role,active]=Array.from(el.closest('tr').querySelectorAll('select'),s=>s.value)
if(role==='admin'&&!confirm('Administrators can see and change everything, including user access. Continue?'))return
el.disabled=true
try{await api('access',{id:el.dataset.user,access:role,active:active==='true'});({staff,leads}=await api('state'));notify('Access saved')}catch(e){notify(e.message)}finally{el.disabled=false}}
function profile(){modal('My profile',`<p>${esc(user.email)}</p><form id=profile>${field('Full name','name',user.name,'required maxlength=80')}${field('Indian mobile number (optional)','phone',user.phone,'type=tel pattern="[6-9][0-9]{9}" maxlength=10')}${field('City (optional)','city',user.city,'maxlength=80')}${submit('Save profile')}</form><details><summary>Change password</summary>${newPassword()}</details>`)}
const newPassword=()=>`<form id=newpass>${field('New password (10 or more characters)','password','','required type=password minlength=10 maxlength=72 autocomplete=new-password')}${field('Type it again','again','','required type=password minlength=10 maxlength=72 autocomplete=new-password')}${submit('Save new password')}</form>`
const recovery=()=>modal('Choose a new password',newPassword())
function workspace(){
main.innerHTML=workspaceHeader('Case management')+`<article><div class=row><h3>${leads.length} cases</h3>${user.role==='Partner'?btn('ask','Refer a client','primary'):btn('due',leads.filter(due).length+' actions due')}</div>
<div class=cols><label>Search<input id=q placeholder="Name, phone, service or case ID"></label><label>Stage<select id=queue>${opts(['All stages','Action due',...stages])}</select></label><label>Service line<select id=line>${opts(['All services',...new Set(leads.map(l=>l.team).filter(Boolean))])}</select></label></div><div id=cases></div></article></section>`
for(let s of ['#q','#queue','#line'])$(s).oninput=filterCases
filterCases();window.scrollTo(0,0)}
function filterCases(){
let s=$('#queue').value,t=$('#line').value,q=$('#q').value.toLowerCase()
$('#cases').innerHTML=leads.filter(l=>(s==='All stages'||s===l.status||s==='Action due'&&due(l))&&(t==='All services'||t===l.team)&&[l.id,l.name,l.product,l.phone,l.assignee,l.provider].join(' ').toLowerCase().includes(q)).map(caseRow).join('')||'<p>No matching cases.</p>'}
function caseRow(l){
let finance=user.role==='Accounts',partner=user.role==='Partner'
let assign=(title,k,roles)=>`<label>${title}<select name=${k}><option value="">Unassigned</option>${opts([...new Set([...staff.filter(x=>x.active&&roles.includes(x.role)).map(x=>x.email),l[k]].filter(Boolean))],l[k])}</select></label>`
return `<details><summary>#${l.id} · ${esc(l.product)} · ${esc(l.name)} <span class="${due(l)?'late':''}"> · ${esc(l.status)} ${due(l)?' · Action due':''}</span><br><small>${esc(l.created.slice(0,10))} UTC · ${esc(l.assignee||'')} ${l.due?' · Follow-up '+esc(l.due):''} ${l.renewal?' · Renewal '+esc(l.renewal):''}</small></summary>
${partner?'Refer only with client consent.':`<form data-id=${l.id}><input type=hidden name=version value=${l.version}>${finance?'':`${btn('docs'+l.id,'Documents')} <a target=_blank rel=noreferrer href="https://wa.me/91${l.phone}">WhatsApp</a> ${l.owner?'<a href="mailto:'+encodeURIComponent(l.owner)+'">Email</a>':''}<p><a href="tel:+91${l.phone}">${l.phone}</a> · ${esc(l.city)} · ${esc(l.owner||'Guest')}</p><p>${esc(l.message)}</p><div class=cols><label>Stage<select name=status>${opts(stages,l.status)}</select></label>${user.admin?assign('Case owner','assignee',['Relationship','Credit'])+assign('Referral partner','partner',['Partner']):''}${field('Lender or insurer','provider',l.provider,'maxlength=150')}${field('Follow-up date','due',l.due,'type=date')}${field('Renewal date','renewal',l.renewal,'type=date')}</div>${area('Document checklist','checklist',l.checklist,'maxlength=1000')}${l.owner?area('Customer reply','reply',l.reply,'maxlength=1000'):''}${area('Internal notes','notes',l.notes,'maxlength=2000')}`}
<div class=cols>${Object.entries(moneyKeys).map(([k,t],i)=>user.admin||(finance?i>=3:i<3)?num(t,k,l[k]):'').join('')}</div>${submit('Save case')}</form>`}
${l.history?.length?table(['UTC','Updated by','Stage'],l.history.map(h=>[h.stamp,h.actor,h.stage])):''}</details>`}
function report(){
main.innerHTML=workspaceHeader('Business performance')+`<article><div class=cols>${field('Case opened from','from','','type=date')}${field('Through','through','','type=date')}</div><div id=stats></div></article></section>`
function refresh(){
let rows=leads.filter(l=>{let dt=new Date(Date.parse(l.created.replace(' ','T')+'Z')+19800000).toISOString().slice(0,10);return dt>=($('[name=from]').value||'')&&dt<=($('[name=through]').value||'9999')})
let sum=(k,r=rows)=>r.reduce((s,l)=>s+Number(l[k]||0),0),won=r=>r.filter(l=>['Completed','Disbursed','Policy issued'].includes(l.status)).length
let metrics={Cases:rows.length,'Successful cases':won(rows),'Conversion':rows.length?(won(rows)*100/rows.length).toFixed(1)+'%':'—',...Object.fromEntries(Object.entries(moneyKeys).map(([k,v])=>[v,rupee(sum(k))])),'Expected balance':rupee(sum('fee')-sum('received')),'Cash less direct costs':rupee(sum('received')-sum('cost'))}
$('#stats').innerHTML=`<div class=metrics>${Object.entries(metrics).map(([k,v])=>`<article><small>${k}</small><strong>${v}</strong></article>`).join('')}</div><small>Current totals for cases opened in the selected period (IST). Success includes disbursement, policy issue or completion. Expected balances may include unearned amounts. Cash less costs excludes overheads and taxes.</small><h3>Pipeline</h3>${stages.map(s=>{let n=rows.filter(l=>l.status===s).length;return n?`${s} · ${n}<div class=bar style="width:${100*n/rows.length}%"></div>`:''}).join('')}${[['team','Service line'],['assignee','Employee'],['provider','Lender or insurer']].map(([k,t])=>table([t,'Cases','Success','Conversion','Disbursed','Expected fees','Collected','Direct costs'],Array.from(new Set(rows.map(l=>l[k]||'Unassigned')),v=>{let a=rows.filter(l=>(l[k]||'Unassigned')===v);return [v,a.length,won(a),(100*won(a)/a.length).toFixed(1)+'%',...['disbursed','fee','received','cost'].map(j=>rupee(sum(j,a)))]}))).join('<br>')}`}
$('main').oninput=()=>{if($('#stats'))refresh()};refresh();window.scrollTo(0,0)}

function product(p=[]){return `<fieldset>${field('Category','category',p[0])}${field('Product','title',p[1])}${area('Description','description',p[2],'required') }${btn('remove','Remove product')}</fieldset>`}
function edit(){main.innerHTML=`<section class=wrap><article><h2>Edit website</h2><form id=save>${['headline','intro','contact','about'].map(k=>area(k.toUpperCase(),k,site[k],'required maxlength=1000')).join('')}<div id=list>${site.products.map(product).join('')}</div>${btn('add','Add product')} ${submit('Publish changes')}</form></article></section>`}
document.onclick=async e=>{
let a=e.target.dataset.act;if(!a)return
if(extra(a,e.target))return; if(a==='close')d.close()
if(a==='home'||a==='browse'){await load();if(a==='browse')$('#products').scrollIntoView()}
if(a==='desk')await load('desk')
if(a==='logout'){await api('logout');await load()}
if(a==='about')modal('About us',`<p>${esc(site.about)}</p><strong>${esc(site.contact)}</strong>`)
if(a.startsWith('cat'))cards(+a.slice(3))
if(a.startsWith('ask')){ask(+a.slice(3));$('#enquire [name=product]').onchange=amount;$('#lang').onchange=language;language();amount()}
if(a==='edit')edit()
if(a==='remove')e.target.closest('fieldset').remove()
if(a==='add')$('#list').insertAdjacentHTML('beforeend',product())
if(['login','register'].includes(a)){
let login=a==='login',title=login?'Sign in':'Create account'
modal(title,`<form id=${a}>${field('Email','email','','required type=email maxlength=200')}${field('Password (10 or more characters)','password','','required type=password minlength=10 maxlength=72')}${submit(title)} ${login?btn('register','Create account')+' '+btn('forgot','Forgot password?'):btn('login','Sign in')}</form>`)}
if(a==='forgot')modal('Reset password',`<p>We will email you a link to choose a new password.</p><form id=forgot>${field('Email','email','','required type=email maxlength=200')}${submit('Send link')}</form>`)}
document.onsubmit=async e=>{
e.preventDefault();let f=e.target;if(f.id==='find')return users(f.q.value).catch(err=>notify(err.message));let b=Object.fromEntries(new FormData(f)),path=f.id==='quick'?'enquire':f.id||'update'
if(path==='offers')b={rows:Array.from(f.querySelectorAll('fieldset'),s=>Array.from(s.querySelectorAll('input'),i=>i.value.trim()))};if(path==='save')b={headline:b.headline,intro:b.intro,about:b.about,contact:b.contact,products:Array.from(f.querySelectorAll('fieldset'),s=>Array.from(s.querySelectorAll('input,textarea'),i=>i.value.trim()))}
if(path==='update'){b.id=f.dataset.id;b.reply||=''}
let button=f.querySelector('.primary');button.disabled=true
try{let r=await api(path,b);if(f.id==='quick')f.reset();if(d.open)d.close()
if(path==='enquire')return modal('Enquiry received',`<p>Your reference is <b>#${r.id}</b>. Our team will call you on ${esc(b.phone)}.</p>`)
if(path==='register'&&r.confirm)return modal('Check your email',`<p>We sent a confirmation link to <b>${esc(b.email)}</b>. Open it to finish creating your account.</p><p>If you already have an account, use Sign in or Forgot password instead.</p>`)
if(path==='forgot')return modal('Check your email','<p>If that email has an account, a reset link is on its way.</p>')
await load(path==='save'?'home':'desk');notify(path==='save'?'Website updated':['login','register'].includes(path)?'Signed in':'Saved')}
catch(err){if(d.open)$('dialog [role=alert]').textContent=err.message;else notify(err.message)}
finally{button.disabled=false}}
window.addEventListener('edfs-recovery',()=>{if(user)recovery()})
load().then(()=>{if(recovering)recovery();else if(linkError)notify(linkError)}).catch(err=>{main.innerHTML=`<section class=wrap><article><h2>Expert Digital Financial Services</h2><p>${esc(sb?'The website could not load. Please refresh in a moment.':err.message)}</p></article></section>`})
