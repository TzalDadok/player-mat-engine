(() => {
  const civs = window.PLAYER_MAT_CIVS || {};
  const mat = document.getElementById('mat');
  const sidebar = document.getElementById('sidebar');
  const tree = document.getElementById('tree');
  let unitPanel = null;
  const select = document.getElementById('civSelect');

  const R = {food:'🥩', wood:'🪵', stone:'🪨', gold:'🪙'};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const costHTML = cost => {
    if (!cost) return '';
    return `<div class="costline">${Object.entries(cost).filter(([,v])=>v!==undefined).map(([k,v])=>`<span class="cost-item"><span class="ri">${R[k]||k}</span>${esc(v)}</span>`).join('')}</div>`;
  };
  const statsHTML = s => s ? `<div class="stats">${s.force!==undefined?`<span class="force">${s.force}</span>`:''}${s.range!==undefined?`<span class="range">${s.range}</span>`:''}${s.move!==undefined?`<span class="move">${s.move}</span>`:''}</div>` : '';

  function renderInlineCost(cost){
    if (!cost) return '';
    return `<span class="inline-cost">${Object.entries(cost).filter(([,v])=>v!==undefined).map(([k,v])=>`<span class="cost-item"><span class="ri">${R[k]||k}</span>${esc(v)}</span>`).join('')}</span>`;
  }

  function renderActionRows(row){
    if (row && row.kind === 'terrain') {
      return `<div class="terrain-action-group" style="grid-row:span ${row.items.length}"><b class="terrain-action-label">${esc(row.label)}</b>${row.items.map(item=>`<div class="terrain-item"><div class="terrain-top"><span class="terrain-name">${esc(item.name)}</span>${renderInlineCost(item.cost)}</div><div class="terrain-text">${esc(item.text)}</div></div>`).join('')}</div>`;
    }
    if (row && row.name) {
      return `<div class="action-row"><b>${esc(row.name)}</b><span class="action-row-detail"><span>${esc(row.text)}</span>${renderInlineCost(row.cost)}</span></div>`;
    }
    const [a,b] = row;
    return `<div class="action-row"><b>${esc(a)}</b><span>${esc(b)}</span></div>`;
  }

  function renderSidebar(c){
    const groups = [
      {num:'↗',cls:'move',title:'MOVER',rows:[['Mover','Mueve tus unidades.']],hint:'1 vez por turno'},
      {num:'⚙',cls:'econ',title:'ECONOMÍA',rows:c.turn.economy},
      {num:'▤',cls:'tech',title:'TECNOLOGÍA',rows:c.turn.technology},
      {num:'⚔',cls:'mil',title:'MILITAR',rows:c.turn.military}
    ];
    const rowUnits = row => row && row.kind === 'terrain' ? row.items.length : 1;
    const groupUnits = group => group.rows.reduce((total,row)=>total+rowUnits(row),0);
    const totalUnits = groups.reduce((total,group)=>total+groupUnits(group),0);
    const renderGroup = group => `<section class="action ${group.cls}"><div class="action-head"><span class="action-num">${group.num}</span><span>${group.title}</span><small>${group.hint||'Elegí 1 acción'}</small></div><div class="action-body">${group.rows.map(renderActionRows).join('')}</div></section>`;
    sidebar.innerHTML = `<div class="sidebar-title"><b>TU TURNO</b><small>Elegí 1 acción por categoría, en el orden que quieras.</small></div>${groups.map(renderGroup).join('')}`;

    // Medir los encabezados, bordes y padding reales; el espacio restante se divide
    // en unidades idénticas entre todas las acciones, sin alturas estimadas.
    const title = sidebar.querySelector('.sidebar-title');
    const sections = [...sidebar.querySelectorAll('.action')];
    const titleHeight = title.getBoundingClientRect().height;
    const overheads = sections.map(section => {
      const head = section.querySelector('.action-head');
      const body = section.querySelector('.action-body');
      const bodyStyle = getComputedStyle(body);
      const sectionStyle = getComputedStyle(section);
      return head.getBoundingClientRect().height
        + parseFloat(bodyStyle.paddingTop) + parseFloat(bodyStyle.paddingBottom)
        + parseFloat(sectionStyle.borderTopWidth) + parseFloat(sectionStyle.borderBottomWidth);
    });
    const available = sidebar.clientHeight - titleHeight - overheads.reduce((sum,value)=>sum+value,0);
    const unitHeight = available / totalUnits;
    sidebar.style.gridTemplateRows = [
      `${titleHeight}px`,
      ...groups.map((group,index)=>`${overheads[index] + groupUnits(group)*unitHeight}px`)
    ].join(' ');
    sections.forEach((section,index) => {
      section.querySelector('.action-body').style.gridTemplateRows =
        `repeat(${groupUnits(groups[index])}, minmax(0, 1fr))`;
    });
  }
  function nodeTextHTML(text){
    const safe = esc(text).replace(/\\n/g,'<br>');
    return safe.replace(/(Unidad disponible:[^.<]*(?:\.)?)/gi,'<strong>$1</strong>');
  }

  function nodeHTML(n){
    const embedded = n.embeddedUnit ? `<div class="embedded-unit"><div class="embedded-head"><span><b>Unidad:</b> ${esc(n.embeddedUnit.title)}</span>${costHTML(n.embeddedUnit.cost)}</div>${statsHTML(n.embeddedUnit.stats)}</div>` : '';
    return `<div class="node ${n.type}${["Maestros Artesanos","Explotación Aurífera","Administración Real","Marcha Disciplinada"].includes(n.title)?" single-line-title":""}">${n.tag?`<div class="node-tag">${esc(n.tag)}</div>`:''}<div class="node-head"><div class="node-title">${esc(n.title)}</div>${costHTML(n.cost)}</div>${statsHTML(n.stats)}${n.text?`<div class="node-text">${nodeTextHTML(n.text)}</div>`:''}${embedded}</div>`;
  }

  function renderTree(c){
    tree.innerHTML = '';
    const corner = document.createElement('div');
    const cornerClass = c.id==='britanicos' ? 'britones-corner' : c.id==='francos' ? 'francos-corner' : c.id==='vikingos' ? 'vikingos-corner' : c.id==='persas' ? 'persas-corner' : '';
    corner.className=`cell corner ${cornerClass}`; corner.innerHTML=`<div class="label">${esc(c.name)}</div>`; tree.appendChild(corner);
    c.buildings.forEach((b,i)=>{
      const d=document.createElement('div'); d.className='cell building-head'+(b.unlock?' locked':''); d.style.gridColumn=String(i+2); d.style.gridRow='1';
      d.innerHTML=`<div class="name">${esc(b.name)}</div>${b.image?`<img src="${esc(b.image)}" alt="">`:""}${b.cost?`<div class="building-cost">${costHTML(b.cost)}</div>`:""}`; tree.appendChild(d);
    });
    c.ages.forEach((a,ai)=>{
      const ac=document.createElement('div'); ac.className='cell age-cell'; ac.style.gridColumn='1'; ac.style.gridRow=String(ai+2);
      ac.innerHTML=`${a.image?`<img src="${esc(a.image)}" alt="">`:``}<span class="age-roman">${esc(a.roman)}</span><div class="age-action-counts" aria-label="Movimiento, comerciar y entrenar unidades militares"><span class="age-action-count"><b>👣</b><strong>${[2,3,3,4][ai]}</strong></span><span class="age-action-count"><b>⇄</b><strong>${ai+1}</strong></span><span class="age-action-count"><b>⚔</b><strong>${ai+1}</strong></span></div><div class="age-info"><span class="age-text">${esc(a.name)}</span>${a.cost?costHTML(a.cost):``}</div>`; tree.appendChild(ac);
      c.buildings.forEach((b,bi)=>{
        const slot=document.createElement('div'); slot.className='cell slot'; slot.dataset.age=a.id; slot.dataset.building=b.id; slot.style.gridColumn=String(bi+2); slot.style.gridRow=String(ai+2);
        const nodes=c.nodes.filter(n=>n.age===a.id&&n.building===b.id); slot.innerHTML=nodes.length?nodes.map(nodeHTML).join(''):'<div class="empty"></div>';
        tree.appendChild(slot);
      });
    });
  }

  function renderUnits(c){
    if (unitPanel) unitPanel.remove();
    if (!c.unitReference) return;
    unitPanel=document.createElement('aside');
    unitPanel.className='unit-reference';
    // El costo procede siempre de las fichas de la civilización, nunca de estimaciones.
    const costsFor = name => {
      const matches=c.nodes.filter(n=>(n.type==='unit'||n.type==='civil') && n.title===name && n.cost);
      const unique=[];
      matches.forEach(n=>{ const key=JSON.stringify(n.cost); if(!unique.some(x=>x.key===key)) unique.push({key,cost:n.cost}); });
      return unique.map(x=>costHTML(x.cost)).join('<span class="unit-cost-or"> / </span>');
    };
    const rows=c.unitReference.units.map(u=>{
      const cost=costsFor(u.name) || (u.cost ? costHTML(u.cost) : '');
      if (c.id==='britanicos') {
        const names={'Arquero Tiro Largo':'Arq. Largo','Escaramuzador':'Escaram.','Trebuchet':'Trebuchet','Misionero':'Misionero'};
        const name=names[u.name]||u.name;
        const attack=esc(u.force)+(u.forceUpgrade?` <em>(+${esc(u.forceUpgrade)})</em>`:'');
        const movement=esc(u.move)+(u.moveUpgrade?` <em>(+${esc(u.moveUpgrade)})</em>`:'');
        return `<div class="unit-table-row"><b title="${esc(u.name)}">${esc(name)}</b><div class="unit-table-cost">${cost||'—'}</div><span>${attack}</span><span>${esc(u.range)}</span><span>${movement}</span></div>`;
      }
      return `<div class="unit-ref-row"><div class="unit-ref-top"><b class="unit-ref-name">${esc(u.name)}</b><div class="unit-ref-stats"><span>${esc(u.force)}${u.forceUpgrade?` <em>(+${esc(u.forceUpgrade)})</em>`:''}</span><span>${esc(u.range)}</span><span>${esc(u.move)}${u.moveUpgrade?` <em>(+${esc(u.moveUpgrade)})</em>`:''}</span></div></div><div class="unit-ref-cost">${cost || '<span class="unit-cost-missing" title="Costo aún no definido">—</span>'}</div></div>`;
    }).join('');
    const upgrades=(c.unitReference.upgrades||[]).map(x=>`<div class="unit-ref-note"><b>${esc(x.name)}</b> — ${esc(x.text)}</div>`).join('');
    const abilities=(c.unitReference.abilities||[]).map(x=>`<div class="unit-ref-note"><b>${esc(x.name)}</b> — ${esc(x.text)}</div>`).join('');
    const bonuses=(c.unitReference.bonuses||[]).map(x=>`<div class="unit-ref-bonus${x.green?' bonus-green':''}"><b>${esc(x.from)}</b> <span>→</span> <b>${esc(x.to)}</b></div>`).join('');
    const defenseBonuses=(c.unitReference.defenseBonuses||[]).map(x=>`<div class="unit-ref-bonus${x.green?' bonus-green':''}"><b>${esc(x.from)}</b> <span>→</span> <b>${esc(x.to)}</b></div>`).join('');
    unitPanel.innerHTML=`<div class="unit-ref-title">UNIDADES</div>${c.id==='britanicos' ? `<div class="unit-table-head"><span>UNIDAD</span><span>COSTO</span><span>⚔</span><span>◎</span><span>👣</span></div>` : `<div class="unit-ref-head"><span></span><span>⚔</span><span>◎</span><span>👣</span></div>`}${rows}<div class="unit-ref-section">MEJORAS</div>${upgrades}<div class="unit-ref-section">HABILIDADES</div>${abilities}<div class="unit-ref-section">BONUS ATAQUE</div>${bonuses}${defenseBonuses ? `<div class="unit-ref-section">BONUS DEFENSA</div>${defenseBonuses}` : ""}`;
    mat.appendChild(unitPanel);
  }

  function render(id){
    const c=civs[id]; if(!c) return;
    mat.dataset.civ = c.id;
    // Physical player-mat size: fixed 14 cm height; width grows with the tech tree.
    const sidebarCm = 6.8;
    const ageCm = 3.6;
    const buildingCm = (40 - sidebarCm - ageCm) / (c.buildings.length + (c.unitReference ? 1 : 0)); // Edificios y unidades: mismo ancho, mat A3 de 40 cm.
    const unitsCm = c.unitReference ? buildingCm : 0;
    mat.style.width = `${sidebarCm + ageCm + (c.buildings.length * buildingCm) + unitsCm}cm`;
    mat.style.height = '15.6cm';
    mat.style.setProperty('--sidebar-w', `${sidebarCm}cm`);
    mat.style.setProperty('--unit-w', `${unitsCm}cm`);
    tree.style.gridTemplateColumns = `${ageCm}cm repeat(${c.buildings.length}, ${buildingCm}cm)`;
    tree.style.right = `${unitsCm}cm`;
    renderSidebar(c); renderTree(c); renderUnits(c);
  }

  const printCiv1=document.getElementById('printCiv1');
  const printCiv2=document.getElementById('printCiv2');
  const empty1=document.createElement('option'); empty1.value=''; empty1.textContent='—';
  const empty2=empty1.cloneNode(true);
  printCiv1.appendChild(empty1);
  printCiv2.appendChild(empty2);
  Object.values(civs).forEach(c=>{
    const o=document.createElement('option');o.value=c.id;o.textContent=c.name;select.appendChild(o);
    const o1=o.cloneNode(true); printCiv1.appendChild(o1);
    const o2=o.cloneNode(true); printCiv2.appendChild(o2);
  });
  printCiv1.value = '';
  printCiv2.value = '';
  select.addEventListener('change',()=>render(select.value));

  document.getElementById('print1v1Btn').onclick=()=>{
    const sheet=document.getElementById('print1v1');
    const current=select.value || Object.keys(civs)[0];
    const civ1=printCiv1.value;
    const civ2=printCiv2.value;

    const snapshot=id=>{
      render(id);
      const clone=mat.cloneNode(true);
      clone.removeAttribute('id');
      clone.classList.remove('grid-guides','show-reference');
      clone.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
      return clone;
    };

    const clones=[];
    if(civ1) clones.push(snapshot(civ1));
    if(civ2) clones.push(snapshot(civ2));
    render(current);

    if(!clones.length) return;

    sheet.innerHTML='';
    if(clones.length===2){
      const row=document.createElement('div');
      row.className='print-1v1-row two-mats';
      clones.forEach(clone=>row.appendChild(clone));
      sheet.appendChild(row);
    }else{
      const row=document.createElement('div');
      row.className='print-1v1-row';
      row.appendChild(clones[0]);
      sheet.appendChild(row);
    }

    const pageStyle=document.createElement('style');
    pageStyle.id='a3PrintPageStyle';
    pageStyle.textContent='@media print{@page{size:A3 landscape;margin:0}}';
    document.head.appendChild(pageStyle);

    document.body.classList.add('print-1v1-mode');
    sheet.setAttribute('aria-hidden','false');

    const cleanup=()=>{
      document.body.classList.remove('print-1v1-mode');
      sheet.setAttribute('aria-hidden','true');
      sheet.innerHTML='';
      pageStyle.remove();
    };
    window.addEventListener('afterprint',cleanup,{once:true});

    requestAnimationFrame(()=>requestAnimationFrame(()=>window.print()));
  };
  // Impresión A4 a escala real: dos mitades verticales por civilización.
  document.getElementById('printA4Btn').onclick=()=>{
    const civ1=printCiv1.value, civ2=printCiv2.value;
    const chosen=[civ1,civ2].filter(Boolean);
    if(!chosen.length){alert('Seleccioná al menos una civilización para imprimir.');return;}
    const current=select.value || Object.keys(civs)[0];
    const sheet=document.getElementById('printA4');
    sheet.innerHTML='';
    const halfCm=20; // Mitades de un mat de 40 cm a tamaño real.
    chosen.forEach(id=>{
      render(id);
      for(const side of ['left','right']){
        const page=document.createElement('div');
        page.className='print-a4-page';
        const viewport=document.createElement('div');
        viewport.className='print-a4-viewport';
        const clone=mat.cloneNode(true);
        clone.removeAttribute('id');
        clone.classList.remove('grid-guides','show-reference');
        clone.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
        clone.style.position='absolute';
        clone.style.top='0';
        clone.style.left=(side==='left' ? '0' : `-${halfCm}cm`);
        clone.style.margin='0';
        clone.style.transform='none';
        viewport.appendChild(clone);
        page.appendChild(viewport);
        sheet.appendChild(page);
      }
    });
    render(current);
    const pageStyle=document.createElement('style');
    pageStyle.textContent='@media print{@page{size:A4 portrait;margin:0}}';
    document.head.appendChild(pageStyle);
    document.body.classList.add('print-a4-mode');
    sheet.setAttribute('aria-hidden','false');
    const cleanup=()=>{
      document.body.classList.remove('print-a4-mode');
      sheet.setAttribute('aria-hidden','true');
      sheet.innerHTML='';
      pageStyle.remove();
    };
    window.addEventListener('afterprint',cleanup,{once:true});
    requestAnimationFrame(()=>requestAnimationFrame(()=>window.print()));
  };
  render(select.value || Object.keys(civs)[0]);
})();
