function showCalendar(){
main.innerHTML='<section class="wrap part dates" id="dates"><h2>Compliance calendar</h2><div class="dialrow"><div class="dial" id="dial"></div><div><div class="chips">'+Object.entries(dueTypes).map(([k,t])=>'<button type="button" data-act="due-type" data-due="'+k+'">'+t+'</button>').join('')+'</div><ol class="due" id="due"></ol><small>Indicative dates only. Check the applicable notification for updates.</small></div></div></section>'
dates()
}
document.addEventListener('click',e=>{
const a=e.target.closest('[data-act]')?.dataset.act
if(['home','browse','todates'].includes(a)){
e.preventDefault();e.stopImmediatePropagation()
if(a==='todates')showCalendar();else location.assign(a==='browse'?'/#services':'/')
}
},true)
renderHome=function(){
if(location.hash==='#dates'){showCalendar();return}
if(user){desk();return}
main.innerHTML='<section class="account-intro"><h1>Your EDFS account</h1><p>Sign in to view your enquiries, messages and documents. Team members can use their assigned workspace.</p><button data-act="login" type="button">Sign in</button><button data-act="register" type="button">Create account</button><p><a href="/">← Back to EDFS</a></p></section>'
}
