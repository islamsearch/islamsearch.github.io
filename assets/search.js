(function(){'use strict';
var form=document.getElementById('sf'),q=document.getElementById('sq'),out=document.getElementById('sr'),
    data=null,idx=document.getElementById('si');
function load(){return data||(data=fetch(idx.value).then(function(r){return r.json();}).then(function(d){data=d;return d;})
  .catch(function(){data=null;return null;}));}
function render(items){if(!items||!items.length){out.innerHTML='<li class="qv-empty">لا نتائج مطابقة.</li>';return;}
out.innerHTML=items.slice(0,60).map(function(x){return '<li><a class="qv-row" href="'+x.u+'"><span class="nm">'+x.n+
  '</span><span class="sz">'+x.k+'</span></a></li>';}).join('');}
form.addEventListener('submit',function(e){e.preventDefault();var t=(q.value||'').trim();if(t.length<2)return;
  load().then(function(d){if(!d){out.innerHTML='<li class="qv-empty">تعذّر تحميل الفهرس.</li>';return;}
  var norm=function(s){return s.replace(/[\u064B-\u0652\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه');};
  var nt=norm(t);render(d.filter(function(x){return norm(x.n).indexOf(nt)>-1;}));});});
if(location.search){var m=/[?&]q=([^&]*)/.exec(location.search);if(m){q.value=decodeURIComponent(m[1].replace(/\+/g,' '));
  form.dispatchEvent(new Event('submit'));}}
})();(function(){'use strict';
var box=document.getElementById('rgrid'),inp=document.getElementById('rq');
if(!box||!inp)return;
var tiles=[].slice.call(box.children);
var norm=function(s){return (s||'').replace(/[\u064B-\u0652\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه');};
inp.addEventListener('input',function(){
  var t=norm(inp.value.trim());
  tiles.forEach(function(a){a.hidden=t.length>0&&norm(a.textContent).indexOf(t)<0;});
});
})();
