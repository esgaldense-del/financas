const B="https://www.gstatic.com/firebasejs/13.4.0/";
const form=document.querySelector("#lf"),msg=t=>document.querySelector("#lmsg").textContent=t;
const ERROS={"auth/invalid-credential":"E-mail ou senha incorretos.","auth/email-already-in-use":"Este e-mail já tem conta. Toque em Entrar.","auth/weak-password":"A senha precisa ter pelo menos 6 caracteres.","auth/invalid-email":"E-mail inválido.","auth/network-request-failed":"Sem conexão com a internet.","auth/too-many-requests":"Muitas tentativas. Aguarde alguns minutos."};
const falha=e=>msg(ERROS[e.code]||"Não foi possível concluir. Tente novamente.");
form.addEventListener("submit",e=>e.preventDefault());
async function iniciar(){
 const cfg=window.FIREBASE_CONFIG;
 if(!cfg||cfg.apiKey==="COLE_AQUI")return msg("Sistema ainda não configurado: preencha o arquivo config.js.");
 const[{initializeApp},A,F]=await Promise.all(["firebase-app.js","firebase-auth.js","firebase-firestore.js"].map(f=>import(B+f)));
 const app=initializeApp(cfg),auth=A.getAuth(app),db=F.getFirestore(app);
 window.cloud={sair:()=>A.signOut(auth),nome:async n=>A.updateProfile(auth.currentUser,{displayName:n}),col:uid=>({
  get:async()=>{const s=await F.getDocsFromServer(F.collection(db,"users",uid,"docs"));return{docs:s.docs.map(d=>({id:d.id,data:()=>JSON.parse(d.data().j)}))}},
  doc:k=>({set:v=>F.setDoc(F.doc(db,"users",uid,"docs",k),{j:JSON.stringify(v)}),delete:()=>F.deleteDoc(F.doc(db,"users",uid,"docs",k))})})};
 const dados=()=>({email:form.email.value.trim(),senha:form.senha.value,nome:form.nome.value.trim()});
 const acao=(fn,novo)=>async()=>{const d=dados();if(!d.email||d.senha.length<6)return msg("Informe o e-mail e uma senha com 6 caracteres ou mais.");msg("Aguarde…");try{const r=await fn(auth,d.email,d.senha);if(novo&&d.nome&&r&&r.user){try{await A.updateProfile(r.user,{displayName:d.nome})}catch(_){}window.setNome&&window.setNome(d.nome)}msg("")}catch(e){falha(e)}};
 form.addEventListener("submit",acao(A.signInWithEmailAndPassword));
 document.querySelector("#criar").onclick=acao(A.createUserWithEmailAndPassword,true);
 document.querySelector("#esqueci").onclick=async()=>{const{email}=dados();if(!email)return msg("Digite seu e-mail primeiro.");try{auth.languageCode="pt-BR";await A.sendPasswordResetEmail(auth,email);msg("Se houver conta com esse e-mail, enviamos o link. Veja também o spam.")}catch(e){falha(e)}};
 A.onAuthStateChanged(auth,u=>{if(u){form.reset();entrar(u)}else sair()});
}
iniciar().catch(()=>msg("Não foi possível conectar. Verifique a internet e recarregue."));
