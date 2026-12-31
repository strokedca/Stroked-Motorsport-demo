import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Window} from 'happy-dom';

const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
const settle=()=>new Promise(resolve=>setTimeout(resolve,50));

async function fixture(options={}){
  const win=new Window({url:options.url||'https://stroked.ca/',settings:{disableJavaScriptFileLoading:true,disableCSSFileLoading:true}});
  const state={current:'aal1',next:'aal2',rejectCode:false,elevate:true,factors:[{id:'verified-totp',status:'verified',factor_type:'totp'}],user:{id:'recovery-owner',email:'offline@example.test'},...options};
  const updates=[],challenges=[],verifications=[];let authChanged=()=>{},release;
  const mfa={
    getAuthenticatorAssuranceLevel:async()=>state.assuranceError?{error:{message:'Authenticator service unavailable'}}:{data:{currentLevel:state.current,nextLevel:state.next},error:null},
    listFactors:async()=>({data:{all:state.factors,totp:state.factors},error:null}),
    challenge:async input=>{challenges.push(input);if(state.holdChallenge)return await new Promise(resolve=>release=resolve);return{data:{id:'recovery-challenge'},error:null};},
    verify:async input=>{verifications.push(input);if(state.rejectCode)return{error:{message:'Invalid authenticator code'}};if(state.elevate)state.current='aal2';return{data:{},error:null};}
  };
  win.supabase={createClient:()=>({auth:{mfa,
    getSession:async()=>({data:{session:{user:state.user}}}),getUser:async()=>({data:{user:state.user}}),
    onAuthStateChange:callback=>{authChanged=callback;return{};},
    updateUser:async(input,redirect)=>{updates.push({input,redirect});return state.next==='aal2'&&state.current!=='aal2'?{error:{message:'AAL2 session is required to update email or password when MFA is enabled.'}}:{data:{user:state.user},error:null};}
  },rpc:async name=>({data:name.endsWith('public_events')||name.endsWith('my_events')?[]:name.endsWith('my_account')?{account_type:'rider',profile:{}}:false})})};
  win.document.write(await read('index.html'));
  const sources=[...win.document.querySelectorAll('script:not([src])')].map(s=>s.textContent);
  for(const path of ['assets/stroked-actions.js','assets/stroked-config.js','assets/stroked-core.js'])sources.push(await read(path));
  sources.push("window.STROKED_CONFIG=Object.freeze({...window.STROKED_CONFIG,authCaptchaSiteKey:''});");
  for(const path of ['assets/stroked-auth-captcha.js','assets/stroked-live.js','assets/stroked-app.js'])sources.push(await read(path));
  win.eval(sources.join('\n'));await settle();
  const form=win.document.getElementById('strokedEmailForm');
  const submit=async(email,confirm=email)=>{
    form.elements.namedItem('new_email').value=email;form.elements.namedItem('confirm_email').value=confirm;
    form.dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true}));await settle();
  };
  const note=()=>win.document.getElementById('strokedEmailStatus').textContent;
  return{win,note,state,updates,challenges,verifications,form,submit,message:()=>win.document.getElementById('sv5Message').textContent,
    switchUser:async user=>{state.user=user;authChanged(user?'SIGNED_IN':'SIGNED_OUT');await settle();},
    releaseChallenge:()=>release?.({data:{id:'recovery-challenge'},error:null}),
    close:async()=>{release?.({data:{id:'recovery-challenge'},error:null});await settle();await win.happyDOM.abort();win.close();}
  };
}

test('a member can ask to change their email, and it is never changed on the spot',async()=>{
  const f=await fixture({current:'aal1',next:'aal1'});try{
    assert.equal(f.win.document.getElementById('strokedEmailCurrent').textContent,'offline@example.test');
    await f.submit('new@example.test','typo@example.test');assert.match(f.note(),/do not match/);
    await f.submit('OFFLINE@example.test');assert.match(f.note(),/already your/);assert.equal(f.updates.length,0);
    await f.submit('new@example.test');assert.equal(f.updates.length,1);
    assert.equal(f.updates[0].input.email,'new@example.test');assert.equal(Object.keys(f.updates[0].input).length,1);
    assert.equal(f.updates[0].redirect.emailRedirectTo,'https://stroked.ca/?auth=confirm');
    assert.match(f.note(),/Open the link we sent to new@example\.test/);assert.equal(f.win.document.getElementById('strokedEmailCurrent').textContent,'offline@example.test');
    await f.switchUser({id:'someone-else',email:'other@example.test'});assert.equal(f.note(),'');
  }finally{await f.close();}
});

test('two-factor accounts must verify first',async()=>{
  const f=await fixture();try{await f.submit('new@example.test');assert.equal(f.updates.length,0);assert.match(f.note(),/authenticator code/);}finally{await f.close();}
});

test('email change links explain what happened',async()=>{
  const base={current:'aal1',next:'aal1'};
  const first=await fixture({...base,user:null,url:'https://stroked.ca/?auth=confirm#message=Confirmation+link+accepted.+Please+proceed+to+confirm+link+sent+to+the+other+email'});
  try{assert.match(first.message(),/other email address/);}finally{await first.close();}
  const last=await fixture({...base,user:{id:'recovery-owner',email:'new@example.test'},url:'https://stroked.ca/?auth=confirm#access_token=x&type=email_change'});
  try{assert.match(last.message(),/sign-in email is now new@example\.test/);}finally{await last.close();}
});
