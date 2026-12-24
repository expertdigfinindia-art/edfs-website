'use strict';
(()=> {
const rawApi=api;
async function needFactor(client){
 const session=await client.auth.getSession()
 if(session.error)throw session.error
 if(!session.data.session)return false
 const assurance=await client.auth.mfa.getAuthenticatorAssuranceLevel()
 if(assurance.error||!assurance.data)throw Error('Unable to verify your session. Refresh to try again.')
 return assurance.data.currentLevel!=='aal2'&&assurance.data.nextLevel==='aal2'
}
async function challenge(){
 let release; const verified=new Promise(r=>{release=r})
 const {data,error}=await sb.auth.mfa.listFactors()
 if(error)throw error
 const factors=(data.totp||[]).filter(f=>f.status==='verified')
 main.innerHTML='<section class="one verify"><h1>EDFS One</h1><h2>Verify your sign-in</h2><p>Enter the six-digit code from your authenticator app.</p><form id="oneVerify" method="post"><select aria-label="Authenticator">'+factors.map((f,i)=>'<option value="'+i+'">'+esc(f.friendly_name||'Authenticator '+(i+1))+'</option>').join('')+'</select><label>Verification code<input required autocomplete="one-time-code" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" name="code"></label><button class="primary">Verify</button><p role="alert"></p></form><button data-one="exit">Sign out</button></section>'
 const form=document.getElementById('oneVerify')
 if(!factors.length){form.querySelector('button').disabled=true;form.querySelector('[role=alert]').textContent='No compatible authenticator. Contact your administrator.'}
 form.addEventListener('submit',async e=>{
 e.preventDefault();e.stopImmediatePropagation()
 const b=form.querySelector('button');if(b.disabled)return;b.disabled=true
 try{const result=await sb.auth.mfa.challengeAndVerify({factorId:factors[form.querySelector('select').selectedIndex].id,code:form.elements.code.value})
 if(result.error||await needFactor(sb))throw Error()
 release()
 }catch{form.querySelector('[role=alert]').textContent='Verification failed. Check your code or try again.'}
 finally{form.elements.code.value='';b.disabled=false}
 })
 return verified
}
api=async function(path,b){
 if(path==='state'&&sb&&await needFactor(sb)){
 await challenge()
 if(await needFactor(sb))throw Error("Verification required")
 }
 return rawApi(path,b)
}
function groupCase(l,day){
 if(l.renewal&&l.renewal<=day)return 'due'
 if(['Closed','Completed','Disbursed','Policy issued'].includes(l.status))return 'closed'
 if(l.due&&l.due<=day)return 'due'
 if(l.status==='Documents pending')return 'docs'
 if(l.status==='Under review')return 'review'
 return 'active'
}
function toolsFor(u){
 if(!u)return []
 if(u.admin)return ['board','cases','users','report','edit','lenders','todates','profile']
 if(u.role==='Accounts')return ['cases','report','todates','profile']
 if(u.role==='Partner')return ['cases','ask','profile']
 if(['Credit','Relationship'].includes(u.role))return ['board','cases','todates','profile']
 return ['profile']
}
const tools={board:'Task board',cases:'Case register',users:'People & access',report:'Reports',edit:'Service settings',lenders:'Lenders',todates:'Compliance calendar',profile:'My profile',ask:'Refer a client'}
const tabs={all:'All cases',due:'Action due',active:'In progress',docs:'Awaiting documents',review:'Review',closed:'Completed'}
let filter='all',query=''
const safe=v=>esc(String(v??''))
function hub(){
 const allowed=toolsFor(user)
 if(!allowed.includes('board'))return legacyDesk()
 const rows=leads||[],day=today()
 const count=k=>rows.filter(l=>groupCase(l,day)===k).length
 main.innerHTML=`<section class="one"><div class="oneHero"><div><small>EDFS ONE &nbsp; / &nbsp; ${user.admin?'ADMINISTRATION':'MY WORKSPACE'}</small><h1>${user.admin?'Team assignments':'My assignments'}</h1><p>${safe(user.email)} · ${safe(day)}</p></div><button data-one="refresh">Refresh cases ↻</button></div>
 <div class="oneGrid"><aside><h3>Applications</h3>${allowed.map(key=>key==='board'?'<button class="chosen" data-one="board">Task board</button>':btn(key,tools[key])).join('')}<a href="/#calc">Financial tools ↗</a><small>ClientVault · offline only</small></aside>
 <div class="oneContent"><div class="oneStats">${['due','active','docs','review'].map(k=>'<button data-filter="'+k+'"><b>'+count(k)+'</b>'+tabs[k]+'</button>').join('')}</div>
 <div class="oneFilters"><input id="oneSearch" type="search" aria-label="Search assignments" placeholder="Client, service, owner or case number"><select id="oneFilter" aria-label="Task status">${Object.entries(tabs).map(([k,t])=>'<option value="'+k+'">'+t+'</option>').join('')}</select></div>
 <div class="oneTools"><p id="oneCount" aria-live="polite"></p><button data-one="clear">Clear filters</button></div>
 <div id="oneRows"></div></div></div></section>`
 const search=document.getElementById('oneSearch'),select=document.getElementById('oneFilter')
 search.value=query;select.value=filter
 search.oninput=()=>{query=search.value;draw()};select.onchange=()=>{filter=select.value;draw()}
 function draw(){
 const matches=rows.filter(l=>(filter==='all'||groupCase(l,day)===filter)&&[l.id,l.name,l.assignee,l.product,l.status].join(' ').toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>Number(groupCase(b,day)==='due')-Number(groupCase(a,day)==='due')||String(a.due||'9999').localeCompare(String(b.due||'9999')))
 document.getElementById('oneCount').textContent=matches.length+' of '+rows.length+' cases · earliest follow-up first'
 document.getElementById('oneRows').innerHTML=matches.map(l=>'<button class="oneTask" data-case="'+Number(l.id)+'"><span><small>#'+Number(l.id)+' · '+safe(l.product)+'</small><b>'+safe(l.name||'Client')+'</b><small>'+safe(l.assignee||'Unassigned')+'</small></span><span><strong>'+safe(l.status)+'</strong><small>'+safe(l.renewal&&l.renewal<=day?'Renewal '+l.renewal:l.due?'Follow-up '+l.due:'No follow-up set')+'</small></span><span>→</span></button>').join('')||'<p class="oneEmpty">No matching assignments. Clear filters or refresh the case list.</p>'
 }
 draw()
 main.querySelectorAll('[data-filter]').forEach(x=>x.onclick=()=>{filter=x.dataset.filter;select.value=filter;draw()})
}
let legacyDesk
document.addEventListener('DOMContentLoaded',()=>{
 legacyDesk=desk
 desk=function(){return toolsFor(user).includes('board')?hub():legacyDesk()}
 const oldHeader=workspaceHeader
 workspaceHeader=function(title){return oldHeader(title)+(toolsFor(user).includes('board')?'<button data-one="board">← EDFS One task board</button>':'')}
 if(user&&main.querySelector('.wrap')&&location.hash!=='#dates'&&toolsFor(user).includes('board'))hub()
})
document.addEventListener('click',async e=>{
 const t=e.target.closest('[data-one],[data-case]')
 if(!t)return
 e.preventDefault();e.stopImmediatePropagation()
 const key=t.dataset.one
 if(key==='exit'){await rawApi('logout');location.reload();return}
 if(!toolsFor(user).includes('board'))return
 if(key==='refresh'){try{await load('desk')}catch{notify('Could not refresh. Please sign in again.')}return}
 if(key==='clear'){filter='all';query=''}
 if(t.dataset.case){
 const item=leads.find(l=>String(l.id)===t.dataset.case)
 if(!item)return
 main.innerHTML=workspaceHeader('Assignment #'+Number(item.id))+'<article>'+caseRow(item)+'</article></section>'
 main.querySelector('details').open=true
 }else hub()
 window.scrollTo(0,0)
},true)
})()
