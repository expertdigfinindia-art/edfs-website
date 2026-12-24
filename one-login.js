// Keep the original application and Supabase session. Only replace its home view.
function showCalendar(){
main.innerHTML='<section class="wrap part dates" id="dates"><h2>Compliance calendar</h2><div class="dialrow"><div class="dial" id="dial"></div><div><div class="chips">'+Object.entries(dueTypes).map(([k,t])=>'<button type="button" data-act="due-type" data-due="'+k+'">'+t+'</button>').join('')+'</div><ol class="due" id="due"></ol><small>Indicative dates only. Check the applicable notification for changes and extensions.</small></div></div></section>'
dates()
}
document.addEventListener('click',e=>{
 const a=e.target.closest('[data-act]')?.dataset.act
 if(['home','browse','todates'].includes(a)){
 e.preventDefault();e.stopImmediatePropagation()
 if(a==='todates')showCalendar()
 else location.assign(a==='browse'?'/#services':'/')
 }
},true)
const roleNames=['Client','Partner','Employee','Admin']
let roleChoice=0
function gatewayScreen(j=0,mode='start'){
roleChoice=j
const [head,accent,desc,ref,status,next]=[
['Your application,','step by step.','See what your advisor has reviewed, which documents are pending and what comes next.','Working capital · ED-104','Documents requested','Next · Add your latest stock statement'],
['Your referrals,','in one view.','Follow each referral from introduction to disbursement and track your payouts.','Referral · ED-109','Disbursement recorded','Next · Review the payout statement'],
['Your day,','in focus.','Review assigned cases, raise queries and share progress with your clients.','Project finance · ED-110','Financial review','Next · Review the project report'],
['Your team,','in sync.','Assign incoming enquiries, monitor progress and review business performance.','New enquiry · ED-111','Awaiting assignment','Next · Select a relationship manager']
][j]
const pos=[1,3,2,0][j]
const action=(text,target,c='help')=>'<button type="button" class="'+c+'" data-screen="'+target+'">'+text+'</button>'
const heading={start:'Welcome to EDFS One',login:'Sign in with email',register:'Create your account',forgot:'Reset your password',help:'Sign-in help',sent:'Check your email'}[mode]
let panel=''
if(mode==='start')panel=action('Continue with email &nbsp; →','login','primary')+'<div class="divider">Other methods · unavailable</div><div class="providers"><button type="button" disabled>Google</button><button type="button" disabled>Microsoft</button></div><small class="phone">Mobile sign-in is currently unavailable.</small>'+action('Need help signing in?','help')
else if(mode==='help'||mode==='sent')panel='<p class="info">'+(mode==='help'?'Use your registered email address. For partner or employee access, ask your EDFS administrator to confirm your assigned role.':'If an email is required, follow the link sent to your account. Please also check your spam folder.')+'</p>'+action('Return to sign in','login','primary')+action('Forgot password?','forgot')
else panel=`<form data-auth="${mode}" method="post"><label>Email address<input type="email" name="email" autocomplete="username" required maxlength="200" placeholder="you@example.com"></label>${mode==='forgot'?'':'<label>Password<input name="password" type="password" required autocomplete="'+(mode==='login'?'current-password':'new-password')+'" '+(mode==='register'?'minlength="10" maxlength="72" placeholder="At least 10 characters"':'')+'></label>'}<p role="alert"></p><button type="submit" class="primary">${mode==='forgot'?'Send reset link':mode==='register'?'Create account':'Sign in'} →</button></form>`+(mode==='login'?action('Forgot password?','forgot')+' &nbsp; '+action('Create account','register'):action('Back to sign in','login'))
main.innerHTML=`<section class="entry"><div class="scene"><div class="identity"><img alt="EDFS" src="edfs-brand.png">Expert Digital<br>Financial Services</div><div><div class="tag">Bhubaneswar · Odisha</div><h1>${head} <br><span>${accent}</span></h1><p>${desc}</p></div><div class="casepanel"><small>ILLUSTRATION &nbsp; / &nbsp; ${ref}</small><b>${status}</b><div class="rail">${[0,1,2,3].map(k=>'<i class="'+(k<pos?'done':k===pos?'now':'')+'"></i>').join('')}</div><small>${next}</small></div></div><div class="gateway"><div class="row"><a class="exit" href="/">← EDFS home</a><small>EDFS One</small></div><h2>${heading}</h2><p>Choose your workspace. Your assigned permissions determine access.</p><div class="rolebar">${roleNames.map((t,k)=>'<button type="button" aria-pressed="'+(j===k)+'" class="'+(j===k?'picked':'')+'" data-work="'+k+'">'+t+'</button>').join('')}</div>${panel}<p class="fine">Use your registered email. Never share a password or verification code.</p></div></section>`
document.body.classList.add('access')
}
document.addEventListener('click',e=>{
const item=e.target.closest('[data-screen],[data-work],[data-act="login"],[data-act="register"],[data-act="forgot"]')
if(!item||user)return
e.preventDefault();e.stopImmediatePropagation()
if(d.open)d.close()
gatewayScreen(Number(item.dataset.work??roleChoice),item.dataset.screen||item.dataset.act||'start')
},true)
document.addEventListener('submit',async e=>{
const f=e.target,mode=f.dataset.auth
if(!mode)return
e.preventDefault();e.stopImmediatePropagation()
const submit=f.querySelector('button[type=submit]'),alert=f.querySelector('[role=alert]')
if(submit.disabled)return
submit.disabled=true
try{
const result=await api(mode,Object.fromEntries(new FormData(f)))
if(mode==='forgot'||(mode==='register'&&result.confirm)){gatewayScreen(roleChoice,'sent');return}
document.body.classList.remove('access')
await load('desk')
}catch(err){if(main.querySelector('.entry'))document.body.classList.add('access');alert.textContent=err.message||'Please try again.'}
finally{submit.disabled=false}
},true)


renderHome=function(){
document.body.classList.remove('access')
if(location.hash==='#dates'){showCalendar();return}
if(user){desk();return}
gatewayScreen()
}
new MutationObserver(()=>{
 document.body.classList.toggle('access',!!document.querySelector('main .entry'))
}).observe(document.querySelector('main'),{childList:true})
