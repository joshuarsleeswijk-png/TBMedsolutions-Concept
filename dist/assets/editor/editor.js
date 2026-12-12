/* Bewerkmodus voor TB Medsolutions.
   Inloggen via Netlify Identity, opslaan via Netlify Git Gateway in de GitHub-repo:
   - teksten en foto-verwijzingen in site/content/overrides.json (en dist/content/overrides.json, zodat het direct online staat)
   - nieuwe foto's in site/assets/uploads en dist/assets/uploads
   Een GitHub Action bouwt daarna de voorgerenderde pagina's opnieuw (voor Google). */
(function(){
  if(window.TBEDIT) return;
  var GW = "/.netlify/git/github";
  var user = null, editing = false, saving = false;
  var pending = { text:{}, img:{} };        /* text: origineel -> nieuw | origineel (= terugzetten); img: origineel pad -> {blob, ext, url} */
  var preview = { img:{} };                 /* blob-URL's van al opgeslagen foto's, tot de site is bijgewerkt */
  var norm = window.TBOV.norm;
  var INLINE_BLOCK = "a,button,summary,label,select,option";

  /* ---------- stijl ---------- */
  var css = document.createElement("style");
  css.textContent = `
  #ov-bar{position:fixed;left:0;right:0;margin:0 auto;width:max-content;bottom:16px;z-index:2147483000;display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;
    background:#173B4F;color:#fff;border-radius:16px;padding:10px 12px;box-shadow:0 18px 50px -12px rgba(0,0,0,.55);font:15px/1.3 system-ui,-apple-system,Segoe UI,sans-serif;max-width:calc(100% - 24px);}
  #ov-bar *{box-sizing:border-box;font-family:inherit;}
  #ov-bar button{min-height:44px;padding:0 16px;border-radius:10px;border:0;font-weight:600;font-size:15px;cursor:pointer;background:rgba(255,255,255,.12);color:#fff;}
  #ov-bar button:hover{background:rgba(255,255,255,.22);}
  #ov-bar button.ov-main{background:#BA451C;}
  #ov-bar button.ov-main:hover{background:#d0552a;}
  #ov-bar button.ov-on{background:#fff;color:#173B4F;}
  #ov-bar button:disabled{opacity:.45;cursor:default;}
  #ov-bar .ov-count{padding:0 6px;font-size:14px;color:rgba(255,255,255,.8);white-space:nowrap;}
  #ov-toast{position:fixed;left:0;right:0;margin:0 auto;width:max-content;bottom:92px;z-index:2147483001;background:#fff;color:#173B4F;border:1px solid #D6CFC4;border-radius:12px;
    padding:12px 18px;font:15px/1.4 system-ui,sans-serif;box-shadow:0 12px 30px -10px rgba(0,0,0,.35);max-width:min(560px,calc(100% - 24px));text-align:center;display:none;}
  #ov-help{position:fixed;inset:0;z-index:2147483002;background:rgba(23,59,79,.55);display:none;align-items:center;justify-content:center;padding:16px;}
  #ov-help .ov-card{background:#fff;color:#173B4F;border-radius:16px;max-width:560px;width:100%;padding:26px;font:15px/1.55 system-ui,sans-serif;max-height:90vh;overflow:auto;}
  #ov-help h3{margin:0 0 10px;font-size:20px;} #ov-help ol{padding-left:20px;margin:0 0 12px;} #ov-help li{margin:6px 0;}
  #ov-help button{min-height:44px;padding:0 18px;border-radius:10px;border:0;background:#BA451C;color:#fff;font-weight:600;cursor:pointer;}
  #ov-pop{position:fixed;z-index:2147483002;background:#fff;border:1px solid #D6CFC4;border-radius:12px;padding:12px;box-shadow:0 18px 40px -12px rgba(0,0,0,.4);width:min(420px,calc(100% - 24px));display:none;font:14px system-ui,sans-serif;color:#173B4F;}
  #ov-pop textarea{width:100%;min-height:70px;border:1px solid #D6CFC4;border-radius:8px;padding:8px;font:15px/1.4 system-ui,sans-serif;resize:vertical;box-sizing:border-box;}
  #ov-pop .ov-row{display:flex;gap:8px;justify-content:flex-end;margin-top:8px;}
  #ov-pop button{min-height:40px;padding:0 14px;border-radius:8px;border:0;cursor:pointer;font-weight:600;}
  #ov-pop .ov-ok{background:#BA451C;color:#fff;} #ov-pop .ov-cancel{background:#F1EDE7;color:#173B4F;}
  #ov-imgbtn{position:fixed;z-index:2147483000;display:none;min-height:40px;padding:0 14px;border-radius:999px;border:0;background:#BA451C;color:#fff;font:600 14px system-ui,sans-serif;cursor:pointer;box-shadow:0 8px 20px -8px rgba(0,0,0,.5);}
  body.ov-edit .ov-t{outline:1px dashed rgba(186,69,28,.45);outline-offset:2px;border-radius:2px;cursor:text;}
  body.ov-edit .ov-t:hover{outline:2px solid #BA451C;background:rgba(227,148,102,.12);}
  body.ov-edit .ov-t:focus{outline:2px solid #BA451C;background:rgba(255,255,255,.9);color:#173B4F;}
  body.ov-edit .ov-t.ov-changed{outline:2px solid #2B727A;}
  body.ov-edit img{cursor:pointer;}
  body.ov-edit img:hover{outline:3px solid #BA451C;outline-offset:-3px;}
  body.ov-edit .reveal{opacity:1!important;transform:none!important;}
  body.ov-edit .faq-item .faq-a{display:block!important;}
  @media (max-width:640px){ #ov-bar{bottom:8px;gap:6px;padding:8px;} #ov-bar button{padding:0 12px;font-size:14px;} #ov-toast{bottom:150px;} }
  `;
  document.head.appendChild(css);

  /* ---------- hulpfuncties ---------- */
  function $(h){ var d=document.createElement("div"); d.innerHTML=h.trim(); return d.firstChild; }
  var toastT=null;
  function toast(msg, ms){ var t=document.getElementById("ov-toast"); if(!t){ t=$('<div id="ov-toast" role="status"></div>'); document.body.appendChild(t);} t.textContent=msg; t.style.display="block"; clearTimeout(toastT); if(ms!==0) toastT=setTimeout(function(){t.style.display="none";}, ms||4500); }
  function count(){ return Object.keys(pending.text).length + Object.keys(pending.img).length; }
  function syncExtra(){
    var x={text:{},img:{}};
    Object.keys(pending.text).forEach(function(k){ x.text[k]=pending.text[k]; });
    Object.keys(preview.img).forEach(function(k){ x.img[k]=preview.img[k]; });
    Object.keys(pending.img).forEach(function(k){ x.img[k]=pending.img[k].url; });
    window.TBOV.extra=x;
  }
  function current(k){ if(Object.prototype.hasOwnProperty.call(pending.text,k)) return pending.text[k]; var d=window.TBOV.data.text||{}; return Object.prototype.hasOwnProperty.call(d,k)?d[k]:k; }
  function b64FromString(str){ return btoa(unescape(encodeURIComponent(str))); }
  function stringFromB64(b){ return decodeURIComponent(escape(atob((b||"").replace(/\s/g,"")))); }
  function b64FromBlob(blob){ return new Promise(function(res,rej){ var fr=new FileReader(); fr.onload=function(){ res(String(fr.result).split(",")[1]); }; fr.onerror=rej; fr.readAsDataURL(blob); }); }

  /* ---------- werkbalk ---------- */
  function buildBar(){
    if(document.getElementById("ov-bar")) return;
    var bar=$('<div id="ov-bar" role="toolbar" aria-label="Website aanpassen">'+
      '<button type="button" data-a="toggle">Aanpassen</button>'+
      '<span class="ov-count" data-a="count">Geen wijzigingen</span>'+
      '<button type="button" class="ov-main" data-a="save" disabled>Opslaan</button>'+
      '<button type="button" data-a="undo" disabled>Ongedaan maken</button>'+
      '<button type="button" data-a="help">Uitleg</button>'+
      '<button type="button" data-a="logout">Uitloggen</button></div>');
    bar.addEventListener("click", function(e){
      var b=e.target.closest("button"); if(!b) return; var a=b.getAttribute("data-a");
      if(a==="toggle") editing?stopEdit():startEdit();
      if(a==="save") save();
      if(a==="undo") undoAll();
      if(a==="help") help(true);
      if(a==="logout"){ if(count() && !confirm("Je hebt wijzigingen die nog niet zijn opgeslagen. Toch uitloggen?")) return; window.netlifyIdentity.logout(); }
    });
    document.body.appendChild(bar);
    var help$=$('<div id="ov-help" role="dialog" aria-modal="true" aria-label="Uitleg"><div class="ov-card">'+
      '<h3>Zo pas je de website aan</h3><ol>'+
      '<li>Ga naar de pagina die je wilt aanpassen.</li>'+
      '<li>Klik onderin op <b>Aanpassen</b>. Alle teksten krijgen een stippellijn.</li>'+
      '<li><b>Tekst:</b> klik in een tekst en typ. Bij knoppen en links opent een klein venster.</li>'+
      '<li><b>Foto:</b> klik op een foto en kies een nieuwe foto van je computer of telefoon.</li>'+
      '<li>Klik op <b>Opslaan</b>. Binnen een minuut staat het online.</li>'+
      '<li>Naar een andere pagina? Zet <b>Aanpassen</b> uit en klik door. Je wijzigingen blijven bewaard tot je opslaat.</li></ol>'+
      '<p><b>Goed om te weten:</b> staat dezelfde tekst op meerdere plekken, bijvoorbeeld een knop, dan verandert hij overal mee. '+
      'Video\'s, telefoonnummers achter knoppen en de opbouw van pagina\'s past Joshua aan.</p>'+
      '<button type="button">Begrepen</button></div></div>');
    help$.addEventListener("click", function(e){ if(e.target===help$||e.target.closest("button")) help(false); });
    document.body.appendChild(help$);
    updateBar();
  }
  function help(on){ var h=document.getElementById("ov-help"); if(h) h.style.display=on?"flex":"none"; }
  function updateBar(){
    var bar=document.getElementById("ov-bar"); if(!bar) return; var n=count();
    bar.querySelector('[data-a="toggle"]').textContent = editing ? "Aanpassen: aan" : "Aanpassen";
    bar.querySelector('[data-a="toggle"]').classList.toggle("ov-on", editing);
    bar.querySelector('[data-a="count"]').textContent = saving ? "Bezig met opslaan..." : n===0 ? "Geen wijzigingen" : n===1 ? "1 wijziging" : n+" wijzigingen";
    bar.querySelector('[data-a="save"]').disabled = n===0 || saving;
    bar.querySelector('[data-a="undo"]').disabled = n===0 || saving;
  }

  /* ---------- tekst bewerken ---------- */
  var SKIP={SCRIPT:1,STYLE:1,NOSCRIPT:1,TEXTAREA:1,OPTION:1,SELECT:1,INPUT:1,IFRAME:1,TITLE:1};
  function wrapAll(root){
    var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null),n,list=[];
    while((n=w.nextNode())) list.push(n);
    list.forEach(function(n){
      var p=n.parentNode; if(!p||SKIP[p.nodeName]) return;
      if(p.closest("#ov-bar,#ov-help,#ov-pop,#ov-toast,svg,.ov-t")) return;
      if(!norm(n.data)) return;
      var k=n.__ovKey||norm(n.data);
      var s=document.createElement("span"); s.className="ov-t"; s.setAttribute("data-k",k);
      if(!p.closest(INLINE_BLOCK)){ s.setAttribute("contenteditable", supportsPlain() ? "plaintext-only" : "true"); s.setAttribute("spellcheck","true"); }
      else s.setAttribute("tabindex","0");
      if(current(k)!==k) s.classList.add("ov-changed");
      p.replaceChild(s,n); s.appendChild(n);
    });
  }
  function unwrapAll(){
    document.querySelectorAll(".ov-t").forEach(function(s){
      var t=document.createTextNode(s.textContent); t.__ovKey=s.getAttribute("data-k"); s.parentNode.replaceChild(t,s);
    });
  }
  var _plain=null; function supportsPlain(){ if(_plain===null){ var d=document.createElement("div"); try{ d.contentEditable="plaintext-only"; _plain=d.contentEditable==="plaintext-only"; }catch(e){ _plain=false; } } return _plain; }
  function commitText(k, raw){
    var v=norm(raw);
    if(!v){ toast("Een tekst kan niet helemaal leeg zijn. De vorige tekst is teruggezet."); v=current(k); }
    var saved=(window.TBOV.data.text||{})[k];
    if(v===(saved!==undefined?saved:k)) delete pending.text[k]; else pending.text[k]=v;
    document.querySelectorAll('.ov-t[data-k="'+CSS.escape(k)+'"]').forEach(function(s){
      if(document.activeElement!==s && s.textContent!==v) s.textContent=v;
      s.classList.toggle("ov-changed", v!==k);
    });
    syncExtra(); updateBar();
  }
  function onFocusOut(e){ var s=e.target.closest&&e.target.closest(".ov-t[contenteditable]"); if(s) commitText(s.getAttribute("data-k"), s.textContent); }
  function onKey(e){
    var s=e.target.closest&&e.target.closest(".ov-t");
    if(!s) return;
    if(e.key==="Enter" && s.hasAttribute("contenteditable")){ e.preventDefault(); s.blur(); }
    if(e.key==="Escape" && s.hasAttribute("contenteditable")){ s.textContent=current(s.getAttribute("data-k")); s.blur(); }
    if((e.key==="Enter"||e.key===" ") && !s.hasAttribute("contenteditable")){ e.preventDefault(); openPop(s); }
  }
  function onPaste(e){
    var s=e.target.closest&&e.target.closest(".ov-t[contenteditable]"); if(!s) return;
    e.preventDefault(); var t=(e.clipboardData||window.clipboardData).getData("text/plain").replace(/\s+/g," ");
    document.execCommand("insertText", false, t);
  }
  function openPop(s){
    var pop=document.getElementById("ov-pop");
    if(!pop){ pop=$('<div id="ov-pop" role="dialog" aria-label="Tekst aanpassen"><label style="display:block;font-weight:600;margin-bottom:6px;">Tekst aanpassen</label><textarea></textarea><div class="ov-row"><button type="button" class="ov-cancel">Annuleren</button><button type="button" class="ov-ok">Klaar</button></div></div>'); document.body.appendChild(pop); }
    var ta=pop.querySelector("textarea"); ta.value=s.textContent;
    var r=s.getBoundingClientRect(); var top=Math.min(window.innerHeight-200, r.bottom+8); pop.style.top=Math.max(8,top)+"px"; pop.style.left=Math.max(12,Math.min(window.innerWidth-pop.offsetWidth-12, r.left))+"px";
    pop.style.display="block"; ta.focus(); ta.select();
    pop.querySelector(".ov-ok").onclick=function(){ commitText(s.getAttribute("data-k"), ta.value); pop.style.display="none"; };
    pop.querySelector(".ov-cancel").onclick=function(){ pop.style.display="none"; };
    ta.onkeydown=function(e){ if(e.key==="Enter"&&!e.shiftKey){ e.preventDefault(); pop.querySelector(".ov-ok").click(); } if(e.key==="Escape") pop.style.display="none"; };
  }

  /* ---------- foto's ---------- */
  var imgBtn=null, imgTarget=null, fileInput=null;
  function onOver(e){
    if(!editing) return; var img=e.target.closest&&e.target.closest("img"); if(!img||img.closest("#ov-bar,#ov-help,#ov-pop")) return;
    var r=img.getBoundingClientRect(); if(r.width<40||r.height<24) return;
    imgTarget=img; if(!imgBtn){ imgBtn=$('<button type="button" id="ov-imgbtn">Foto vervangen</button>'); imgBtn.addEventListener("click", function(ev){ ev.preventDefault(); ev.stopPropagation(); pickImage(imgTarget); }); document.body.appendChild(imgBtn); }
    imgBtn.style.display="block"; imgBtn.style.top=Math.max(8,r.top+10)+"px"; imgBtn.style.left=Math.max(8,r.left+10)+"px";
  }
  function pickImage(img){
    if(!img) return;
    if(!fileInput){ fileInput=document.createElement("input"); fileInput.type="file"; fileInput.accept="image/*"; fileInput.style.display="none"; document.body.appendChild(fileInput); }
    fileInput.value=""; fileInput.onchange=function(){ var f=fileInput.files&&fileInput.files[0]; if(f) useImage(img,f); };
    fileInput.click();
  }
  function useImage(img, file){
    if(file.size>25*1024*1024){ toast("Deze foto is te groot (meer dan 25 MB). Kies een kleinere foto."); return; }
    toast("Foto wordt klaargezet...", 0);
    var orig=img.getAttribute("data-ov-orig")||img.getAttribute("src");
    var url=URL.createObjectURL(file); var im=new Image();
    im.onload=function(){
      var max=1800, sc=Math.min(1, max/Math.max(im.naturalWidth,im.naturalHeight));
      var c=document.createElement("canvas"); c.width=Math.round(im.naturalWidth*sc); c.height=Math.round(im.naturalHeight*sc);
      c.getContext("2d").drawImage(im,0,0,c.width,c.height); URL.revokeObjectURL(url);
      var keepAlpha=/png$/i.test(orig||"")||/png/.test(file.type);
      c.toBlob(function(blob){
        if(!blob){ toast("Deze foto kon niet worden gelezen. Probeer een JPG of PNG."); return; }
        var ext=blob.type==="image/webp"?"webp":blob.type==="image/png"?"png":"jpg";
        if(blob.type!=="image/webp" && !keepAlpha){ c.toBlob(function(b2){ done(b2,"jpg"); },"image/jpeg",0.85); return; }
        done(blob,ext);
      },"image/webp",0.82);
    };
    im.onerror=function(){ toast("Deze foto kon niet worden gelezen. Probeer een JPG of PNG."); };
    im.src=url;
    function done(blob,ext){
      if(pending.img[orig]&&pending.img[orig].url) URL.revokeObjectURL(pending.img[orig].url);
      pending.img[orig]={blob:blob,ext:ext,url:URL.createObjectURL(blob)};
      syncExtra(); window.TBOV.apply(document.body); updateBar();
      toast("Foto staat klaar. Klik op Opslaan om hem online te zetten.");
    }
  }

  /* ---------- aan/uit ---------- */
  function blockClicks(e){
    if(!editing) return;
    if(e.target.closest("#ov-bar,#ov-help,#ov-pop,#ov-imgbtn,#netlify-identity-widget")) return;
    var img=e.target.closest("img");
    if(img){ e.preventDefault(); e.stopPropagation(); pickImage(img); return; }
    var s=e.target.closest(".ov-t");
    if(s && !s.hasAttribute("contenteditable")){ e.preventDefault(); e.stopPropagation(); openPop(s); return; }
    if(e.target.closest("a,button,[onclick],label,summary")){ e.preventDefault(); e.stopPropagation(); }
  }
  function startEdit(){
    editing=true; document.body.classList.add("ov-edit");
    document.querySelectorAll(".faq-item").forEach(function(f){ f.classList.add("open"); });
    document.querySelectorAll("details").forEach(function(d){ d.open=true; });
    document.querySelectorAll(".reveal").forEach(function(r){ r.classList.add("in"); });
    wrapAll(document.body); updateBar();
    toast("Klik op een tekst of foto om die aan te passen.");
  }
  function stopEdit(){
    var a=document.activeElement; if(a&&a.classList&&a.classList.contains("ov-t")) a.blur();
    editing=false; document.body.classList.remove("ov-edit"); unwrapAll();
    if(imgBtn) imgBtn.style.display="none"; var pop=document.getElementById("ov-pop"); if(pop) pop.style.display="none";
    window.TBOV.apply(document.body); updateBar();
    if(count()) toast("Je wijzigingen zijn bewaard. Vergeet niet op Opslaan te klikken.");
  }
  function undoAll(){
    if(!confirm("Alle wijzigingen die je nog niet hebt opgeslagen ongedaan maken?")) return;
    Object.keys(pending.img).forEach(function(k){ URL.revokeObjectURL(pending.img[k].url); });
    pending={text:{},img:{}}; syncExtra();
    var was=editing; if(was) stopEdit(); if(typeof router==="function") router(); if(was) startEdit();
    updateBar(); toast("Je niet-opgeslagen wijzigingen zijn ongedaan gemaakt.");
  }

  /* ---------- opslaan via Git Gateway ---------- */
  function gw(path, opts){
    opts=opts||{};
    return user.jwt().then(function(t){
      return fetch(GW+path,{method:opts.method||"GET",headers:{"Authorization":"Bearer "+t,"Content-Type":"application/json"},body:opts.body?JSON.stringify(opts.body):undefined});
    }).then(function(r){
      if(!r.ok) return r.text().then(function(tx){ var e=new Error(r.status+" "+tx); e.status=r.status; throw e; });
      return r.status===204?null:r.json();
    });
  }
  function slug(s){ return (s||"foto").split("/").pop().replace(/\.[a-z0-9]+$/i,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40)||"foto"; }
  async function save(){
    if(saving||!count()) return;
    var a=document.activeElement; if(a&&a.classList&&a.classList.contains("ov-t")) a.blur();
    saving=true; updateBar(); toast("Bezig met opslaan...", 0);
    try{
      var blobs={};  /* orig -> {sha, path} */
      for(var orig in pending.img){
        var pi=pending.img[orig];
        var b=await gw("/git/blobs",{method:"POST",body:{content:await b64FromBlob(pi.blob),encoding:"base64"}});
        blobs[orig]={sha:b.sha,path:"assets/uploads/"+Date.now()+"-"+slug(orig)+"."+pi.ext};
      }
      var cur=null;
      for(var attempt=0; attempt<4; attempt++){
        var ref=await gw("/git/refs/heads/main"); var head=ref.object.sha;
        var commit=await gw("/git/commits/"+head);
        cur={text:{},img:{}};
        try{ var f=await gw("/contents/site/content/overrides.json?ref="+head); cur=JSON.parse(stringFromB64(f.content)); cur.text=cur.text||{}; cur.img=cur.img||{}; }catch(e){ if(e.status!==404) throw e; }
        Object.keys(pending.text).forEach(function(k){ var v=pending.text[k]; if(v===k) delete cur.text[k]; else cur.text[k]=v; });
        var tree=[];
        Object.keys(blobs).forEach(function(o){ cur.img[o]="/"+blobs[o].path;
          tree.push({path:"site/"+blobs[o].path,mode:"100644",type:"blob",sha:blobs[o].sha},{path:"dist/"+blobs[o].path,mode:"100644",type:"blob",sha:blobs[o].sha}); });
        var json=JSON.stringify(cur,null,2)+"\n";
        var jb=await gw("/git/blobs",{method:"POST",body:{content:json,encoding:"utf-8"}});
        tree.push({path:"site/content/overrides.json",mode:"100644",type:"blob",sha:jb.sha},{path:"dist/content/overrides.json",mode:"100644",type:"blob",sha:jb.sha});
        var t=await gw("/git/trees",{method:"POST",body:{base_tree:commit.tree.sha,tree:tree}});
        var who=(user.user_metadata&&user.user_metadata.full_name)||user.email||"beheerder";
        var n=Object.keys(pending.text).length, m=Object.keys(pending.img).length;
        var c=await gw("/git/commits",{method:"POST",body:{message:"Website aangepast via bewerkmodus door "+who+" ("+n+" tekst"+(n===1?"":"en")+", "+m+" foto"+(m===1?"":"'s")+")",tree:t.sha,parents:[head]}});
        try{ await gw("/git/refs/heads/main",{method:"PATCH",body:{sha:c.sha}}); break; }
        catch(e){ if(e.status===422 && attempt<3) continue; throw e; }
      }
      Object.keys(pending.img).forEach(function(k){ preview.img[k]=pending.img[k].url; });
      window.TBOV.data=cur; document.getElementById("ov-data").textContent=JSON.stringify(cur);
      pending={text:{},img:{}}; syncExtra();
      document.querySelectorAll(".ov-t.ov-changed").forEach(function(s){ s.classList.toggle("ov-changed", s.textContent!==s.getAttribute("data-k")); });
      saving=false; updateBar();
      toast("Opgeslagen. Binnen een minuut staat het online voor iedereen.", 7000);
    }catch(e){
      saving=false; updateBar(); console.error(e);
      toast(e.status===401||e.status===403 ? "Je bent uitgelogd of hebt geen toegang. Log opnieuw in en probeer het nog eens." : "Opslaan is niet gelukt. Je wijzigingen staan er nog. Probeer het zo nog eens of laat het Joshua weten.", 9000);
    }
  }

  /* ---------- inloggen ---------- */
  function onLogin(u){
    user=u; buildBar(); if(window.netlifyIdentity) window.netlifyIdentity.close();
    if(/^\/(bewerken|admin)\/?$/.test(location.pathname)){ history.replaceState(null,"","/"); if(typeof router==="function") router(); setTimeout(function(){ startEdit(); help(true); },300); }
  }
  function onLogout(){
    user=null; if(editing) stopEdit(); var b=document.getElementById("ov-bar"); if(b) b.remove();
    pending={text:{},img:{}}; syncExtra(); toast("Je bent uitgelogd.");
  }
  window.TBEDIT={ login:function(){ if(window.netlifyIdentity) window.netlifyIdentity.open("login"); } };
  document.addEventListener("click", blockClicks, true);
  document.addEventListener("focusout", onFocusOut, true);
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("paste", onPaste, true);
  document.addEventListener("mouseover", onOver, true);
  window.addEventListener("scroll", function(){ if(imgBtn) imgBtn.style.display="none"; }, {passive:true});
  window.addEventListener("beforeunload", function(e){ if(count()){ e.preventDefault(); e.returnValue=""; } });
  /* Klikt ze tijdens bewerken toch op terug in de browser: pagina opnieuw inpakken */
  window.addEventListener("popstate", function(){ if(editing) setTimeout(function(){ wrapAll(document.body); },50); });

  var sc=document.createElement("script"); sc.src="/assets/editor/identity.js?v=2";
  sc.onload=function(){
    var ni=window.netlifyIdentity;
    /* de widget start zichzelf bij het laden; daarna alleen taal en gebeurtenissen koppelen */
    if(ni.setLocale) ni.setLocale("nl");
    ni.on("login", onLogin);
    ni.on("logout", onLogout);
    var u=ni.currentUser();
    if(u) onLogin(u); else if(/^\/(bewerken|admin)\/?$/.test(location.pathname) && !/_token=/.test(location.hash)) ni.open("login");
  };
  document.head.appendChild(sc);
})();
