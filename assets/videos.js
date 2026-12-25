(function(){'use strict';
var f=document.getElementById('vf'),q=document.getElementById('vq'),out=document.getElementById('vr'),data=null;
function load(){return data||(data=fetch('../data/videos.json').then(function(r){return r.json();}).then(function(d){data=d;return d;}).catch(function(){return null;}));}
function render(xs){out.innerHTML=xs.length?xs.map(function(x){return '<li><a class="qv-row" href="'+x.s+'/"><span class="nm">'+x.t+'</span><span class="sz">'+x.r+'</span></a></li>';}).join(''):'<li class="qv-empty">لا نتائج.</li>';}
if(f&&q&&out)f.addEventListener('submit',function(e){e.preventDefault();var t=(q.value||'').trim();if(t.length<2)return;
 load().then(function(d){if(!d)return;var n=function(s){return (s||'').replace(/[ً-ْٰـ]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه');};
 render(d.filter(function(x){return n(x.t).indexOf(n(t))>-1||n(x.r).indexOf(n(t))>-1||n(x.sn).indexOf(n(t))>-1;}));});});
document.addEventListener('click',function(e){var b=e.target.closest('.qv-video-btn');if(!b)return;
 var box=b.parentNode,vid=box.getAttribute('data-vid');if(!vid)return;
 box.innerHTML='<iframe src="https://www.youtube-nocookie.com/embed/'+vid+'?autoplay=1&rel=0" title="فيديو" '
  +'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>';
 var f=box.querySelector('iframe');setTimeout(function(){if(!f)return;try{if(!f.contentWindow||f.contentWindow.length===0)box.insertAdjacentHTML('afterend','<p class=\"qv-vnote\">لو المشغّل مش شغّال، المصدر غير متاح مؤقتًا — <a href=\"https://www.youtube.com/watch?v='+vid+'\" target=\"_blank\" rel=\"noopener nofollow\">افتحه في يوتيوب</a>.</p>');}catch(e){}},2500);});
})();