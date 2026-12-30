'use strict';
(() => {
  const one = id => document.getElementById(id);
  const zh = document.documentElement.lang.startsWith('zh');
  const label = (en, cn) => zh ? cn : en;
  function timer() {
    const readout = one('readout'), start = one('start'), edit = one('edit');
    const title = document.title, controls = one('controls'), options = one('duration');
    const reset = one('reset'), timerMode = one('timerMode'), clockMode = one('clockMode');
    const feedback = one('feedback'), date = one('clockDate'), initial = feedback.textContent;
    let clock = location.hash === '#clock';
    let phase = 'idle', seconds = 1500, remaining = seconds*1000, until = 0, pulse = 0;
    const pad = n => String(n).padStart(2,'0');
    const format = ms => {
      const s = Math.max(0,Math.ceil(ms/1000));
      return pad(Math.floor(s/60))+':'+pad(s%60);
    };
    const set = (node,t) => { if(node.textContent !== t) node.textContent = t; };
    const pressed = (node,v) => node.setAttribute('aria-pressed',String(v));
    function menu(open) {
      options.hidden = !open;
      edit.setAttribute('aria-expanded',String(open));
      feedback.hidden = open;
      if(open) options.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
    }
    function remainingTime() { return phase === 'running' ? Math.max(0,until-Date.now()) : remaining; }
    const dateFmt = new Intl.DateTimeFormat(zh?'zh-CN':'en-US',{weekday:'short',month:'short',day:'numeric'});
    function tick() {
      const left = remainingTime();
      if (phase === 'running' && left === 0) {
        remaining = 0;
        phase = 'finished';
        render();
        return;
      }
      if(clock) {
        const d = new Date();
        set(readout,pad(d.getHours())+':'+pad(d.getMinutes()));
        set(date,dateFmt.format(d));
      } else set(readout,format(left));
      const nextTitle = phase === 'running' ? format(left)+' · '+label('RuGui Focus','入轨专注') :
                       phase === 'finished' ? label('Session complete · RuGui Focus','专注完成 · 入轨专注') : title;
      if(document.title !== nextTitle) document.title = nextTitle;
    }
    function render() {
      menu(false);
      const playing = phase==='running', paused = phase==='paused', end = phase==='finished';
      pressed(timerMode,!clock);
      pressed(clockMode,clock);
      controls.hidden = !clock ? false : phase==='idle';
      date.hidden = !clock;
      one('preview').classList.toggle('showingTime',clock);
      edit.hidden = playing || paused;
      reset.hidden = !edit.hidden;
      set(start.querySelector('span'),
          playing ? label('Pause','暂停') : paused ? label('Resume','继续') :
          end ? label('Start again','再来一轮') : label('Start timer','开始计时'));
      start.querySelector('path').setAttribute('d',playing ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M6 4a1 1 0 0 1 1.55-.85l13 8a1 1 0 0 1 0 1.7l-13 8A1 1 0 0 1 6 20Z');
      edit.firstChild.nodeValue = (seconds/60)+label(' min',' 分钟');
      set(feedback, end ? label('Session complete. Take a break.','专注完成，休息一会儿吧。') :
          paused ? label('Timer paused.','计时已暂停。') :
          playing ? label('Keep this tab open. This session stays here.','请保留此标签页。计时只在本页运行。') :
          clock ? label('Your local time · 24-hour clock','本地时间，24 小时制') : initial);
      clearInterval(pulse);
      if (clock || playing) pulse=setInterval(tick,playing ? 250 : 1000);
      tick();
    }
    function switchMode(on) {
      clock=on;
      if(location.hash==='#clock' && !on) history.replaceState(null,'',location.pathname+location.search+'#preview');
      render();
    }
    timerMode.onclick=()=>switchMode(false);
    clockMode.onclick=()=>switchMode(true);
    start.onclick=()=>{
      if(phase==='running'){
        remaining=remainingTime();
        phase=remaining===0 ? 'finished' : 'paused';
      } else {
        if(phase!=='paused') remaining=seconds*1000;
        until=Date.now()+remaining;
        phase='running';
      }
      clock=false;
      render();
    };
    function resetTime() {
      clock=false;
      phase='idle';
      remaining=seconds*1000;
      render();
    }
    reset.onclick=()=>{resetTime();start.focus({preventScroll:true});};
    edit.onclick=()=>menu(options.hidden);
    const choices = Array.from(options.querySelectorAll('[data-min]'));
    choices.forEach(button=>button.onclick=()=>{
      if(phase==='running'||phase==='paused')return;
      seconds=Number(button.dataset.min)*60;
      choices.forEach(item=>pressed(item,item===button));
      resetTime();
      edit.focus({preventScroll:true});
    });
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!options.hidden){menu(false);edit.focus({preventScroll:true});}
    });
    document.addEventListener('click',e=>{
      if(!options.hidden&&!edit.contains(e.target)&&!options.contains(e.target))menu(false);
    });
    window.addEventListener('pageshow',tick);
    document.addEventListener('visibilitychange',tick);
    window.addEventListener('hashchange',()=>{if(location.hash==='#clock')switchMode(true);});
    render();
    one('interface').hidden=false;
  }
  function catalogue() {
    const entries=Array.from(document.querySelectorAll('.entry'));
    const chapters=Array.from(document.querySelectorAll('.chapter'));
    const query=one('query'), found=one('found'), search=one('findPanel');
    const normal=s=>s.normalize('NFKC').toLowerCase().replace(/[\s·*._\-–—]/g,'');
    const matchText=entries.map(el=>normal(el.dataset.key+' '+el.querySelector('summary').textContent+' '+el.querySelector('.note p').textContent));
    function feature(el) {
      const image=el.querySelector('.note img');
      one('selectedView').src=image.src;
      one('selectedView').alt=image.alt;
      one('selectedName').textContent=el.querySelector('strong').textContent;
      one('selectedLink').href=el.querySelector('.sceneLink').href;
    }
    // Keep independent notes open, so scrolling and a second comparison never jump.
    function selectHash(scroll) {
      const el=entries.find(el=>'#'+el.id===location.hash);
      if(!el)return;
      if(el.hidden) {query.value='';filter();}
      el.open=true;
      feature(el);
      if(scroll) requestAnimationFrame(()=>el.scrollIntoView({block:'start'}));
    }
    function filter() {
      const needle=normal(query.value), visible=[];
      entries.forEach((el,i)=>{
        el.hidden=!matchText[i].includes(needle);
        if(!el.hidden) visible.push(el);
      });
      chapters.forEach(el=>el.hidden=!el.querySelector('.entry:not([hidden])'));
      found.textContent=visible.length+' / '+entries.length;
      one('empty').hidden=visible.length!==0;
      if(visible.length) feature(visible[0]);
      if(needle&&visible.length===1) visible[0].open=true;
    }
    entries.forEach(el=>el.addEventListener('toggle',()=>{
      if(el.open&&!el.hidden)feature(el);
    }));
    query.oninput=filter;
    one('clear').onclick=()=>{query.value='';filter();query.focus();};
    window.addEventListener('hashchange',()=>selectHash(true));
    document.querySelectorAll('.contents a, .permalink').forEach(a=>a.addEventListener('click',()=>{
      if(a.hash===location.hash)selectHash(true);
    }));
    search.hidden=false;
    document.body.classList.add('enhanced');
    selectHash(true);
  }
  if (one('readout')) timer();
  if (one('query')) catalogue();
  const language=document.querySelector('.language');
  if(language && document.body.classList.contains('worlds')) {
    const plain=language.href;
    function keepScene(){
      const note=one(location.hash.slice(1));
      language.href=plain+(note && note.classList.contains('entry') ? location.hash : '');
    }
    window.addEventListener('hashchange',keepScene);
    keepScene();
  }
})();
