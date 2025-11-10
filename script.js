const $ = id => document.getElementById(id);

// --- Estado principal ---
let materias = [];
let preguntas = []; // cada pregunta: { texto, correctas[], incorrectas[], opciones[], seleccion: Set, marcada:boolean }
let ordenPreguntas = [];
let indice = 0;
let puntaje = 0;
let puntajeMax = 0; // = preguntas.length
let modoEstudio = false;
let marcadas = new Set(); // indices reales (ordenPreguntas) marcados
let historial = JSON.parse(localStorage.getItem('historial_cuestionarios') || '[]');
let origen = 'upload'; // 'upload' | 'materias'
let ultimaSesionKey = 'cuestionario_sesion_actual_v1';

// --- Refs DOM ---
const inputArchivos = $('input-archivos');
const btnCargar = $('btn-cargar');
const btnEmpezar = $('btn-empezar');
const infoTotal = $('info-total');
const infoBien = $('info-bien');
const infoMal = $('info-mal');
const pantallaInicial = $('pantalla-inicial');
const quizArea = $('quiz-area');
const textoPregunta = $('texto-pregunta');
const formOpciones = $('form-opciones');
const indiceSpan = $('indice');
const totalSpan = $('total');
const puntajeAcumulado = $('puntaje-acumulado');
const btnSiguiente = $('btn-siguiente');
const btnAnterior = $('btn-anterior');
const btnMarcar = $('btn-marcar');
const btnIrMarcadas = $('btn-ir-marcadas');
const cantMarcadasSpan = $('cant-marcadas');
const resultadoDiv = $('resultado');
const puntajeFinal = $('puntaje-final');
const puntajeMaximoSpan = $('puntaje-maximo');
const porcentajeSpan = $('porcentaje');
const btnReiniciar = $('btn-reiniciar');
const btnExportar = $('btn-exportar');
const resumenRespuestasDiv = $('resumen-respuestas');
const chkModoEstudio = $('chk-modo-estudio');
const chkRetomar = $('chk-retomar');
const historialDiv = $('historial');
const btnLimpiarHistorial = $('btn-limpiar-historial');
const barraProgreso = $('barra-progreso');
const selectOrigen = $('select-origen');
const grupoMateria = $('grupo-materia');
const grupoArchivo = $('grupo-archivo');
const grupoUpload = $('grupo-upload');
const selectMateria = $('select-materia');
const selectArchivo = $('select-archivo');
const btnTogglePanel = $('btn-toggle-panel');
const panel = $('panel');
const chkMezclarPreguntas = $('chk-mezclar-preguntas');
const chkMezclarOpciones = $('chk-mezclar-opciones');
const btnSelectAllArchivos = $('btn-select-all-archivos');

// --- Utilidades ---
function shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } }

function parsePreguntas(text) {
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l);
    const out = []; let current = null;
    for (const line of lines) {
        const [kRaw, ...rest] = line.split(':');
        if (!rest.length) continue;
        const key = kRaw.trim().toLowerCase();
        const value = rest.join(':').trim();
        if (key === 'p') {
            if (current) out.push(current);
            current = { texto: value, correctas: [], incorrectas: [] };
        } else if (key === 'oc' || key === 'oi') {
            if (!current) continue;
            (key === 'oc' ? current.correctas : current.incorrectas).push(value);
        }
    }
    if (current) out.push(current);
    return out;
}

async function cargarMateriasJSON() {
    const res = await fetch('materias.json');
    if (!res.ok) throw new Error('No se pudo cargar materias.json');
    return res.json();
}

function prepararPreguntas() {
    preguntas.forEach(q => {
        q.opciones = [
            ...q.correctas.map(t => ({ text: t, correct: true })),
            ...q.incorrectas.map(t => ({ text: t, correct: false }))
        ];
        if (chkMezclarOpciones?.checked !== false) shuffle(q.opciones);
        q.seleccion = new Set();
        q.marcada = false;
    });
    ordenPreguntas = preguntas.map((_, i) => i);
    if (chkMezclarPreguntas?.checked !== false) shuffle(ordenPreguntas);
    puntaje = 0; puntajeMax = preguntas.length; indice = 0; infoBien.textContent = '0'; infoMal.textContent = '0';
    infoTotal.textContent = preguntas.length;
    puntajeAcumulado.textContent = '0';
    totalSpan.textContent = preguntas.length;
    indiceSpan.textContent = '0';
    actualizarBarra();
    marcadas.clear(); cantMarcadasSpan.textContent = '0';
    guardarSesion();
}

function actualizarBarra() {
    if (!preguntas.length) { barraProgreso.style.width = '0%'; return; }
    const pct = ((indice) / preguntas.length) * 100;
    barraProgreso.style.width = pct + '%';
}

function renderPregunta(pos) {
    if (pos < 0 || pos >= ordenPreguntas.length) return;
    const q = preguntas[ordenPreguntas[pos]];
    indiceSpan.textContent = pos + 1;
    textoPregunta.textContent = q.texto;
    formOpciones.innerHTML = '';

    q.opciones.forEach((op, i) => {
        const label = document.createElement('label');
        label.className = 'flex items-start gap-2 p-2 border rounded cursor-pointer bg-white hover:bg-gray-50 transition';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.dataset.index = i;
        cb.checked = q.seleccion.has(i);
        cb.className = 'mt-0.5';
        cb.addEventListener('change', () => {
            if (cb.checked) q.seleccion.add(i); else q.seleccion.delete(i); guardarSesion();
        });
        const span = document.createElement('span');
        span.textContent = op.text;
        label.appendChild(cb); label.appendChild(span);
        formOpciones.appendChild(label);
    });

    // Estado visual si ya fue evaluada en modo estudio
    if (modoEstudio && q.seleccion.size) mostrarCorreccion(q);

    btnMarcar.classList.toggle('ring-2', q.marcada);
    btnMarcar.classList.toggle('ring-yellow-500', q.marcada);
    actualizarBarra();
}

function evaluarPregunta(pos) {
    const q = preguntas[ordenPreguntas[pos]];
    if (!q) return;
    const seleccionadas = Array.from(q.seleccion);
    const totalCorrectas = q.correctas.length || 1;
    const correctasElegidas = seleccionadas.filter(i => q.opciones[i]?.correct).length;
    const bien = correctasElegidas === totalCorrectas && seleccionadas.length === totalCorrectas;

    if (bien) infoBien.textContent = String(Number(infoBien.textContent) + 1);
    else infoMal.textContent = String(Number(infoMal.textContent) + 1);

    puntaje += correctasElegidas / totalCorrectas;
    puntajeAcumulado.textContent = puntaje.toFixed(2);
    if (modoEstudio) mostrarCorreccion(q);
}

function mostrarCorreccion(q) {
    [...formOpciones.querySelectorAll('label')].forEach((label, idx) => {
        const op = q.opciones[idx];
        label.classList.remove('bg-green-100','bg-red-100','border-green-400','border-red-400');
        if (op.correct) {
            label.classList.add('bg-green-100','border-green-400');
        } else if (q.seleccion.has(idx)) {
            label.classList.add('bg-red-100','border-red-400');
        }
    });
}

function terminar() {
    quizArea.classList.add('hidden');
    resultadoDiv.classList.remove('hidden');
    puntajeFinal.textContent = puntaje.toFixed(2);
    puntajeMaximoSpan.textContent = puntajeMax;
    porcentajeSpan.textContent = ((puntaje / puntajeMax) * 100).toFixed(1) + '%';
    generarResumen();
    guardarHistorial();
    limpiarSesion();
}

function generarResumen() {
    resumenRespuestasDiv.innerHTML = '';
    preguntas.forEach((q, idxReal) => {
        const div = document.createElement('div');
        div.className = 'p-2 border rounded';
        const numero = ordenPreguntas.indexOf(idxReal) + 1;
        let html = `<div class="font-semibold mb-1">${numero}. ${q.texto}</div>`;
        html += '<ul class="ml-4 list-disc space-y-1">';
        q.opciones.forEach((op, i) => {
            const marcado = q.seleccion.has(i);
            const esCorrecta = op.correct;
            html += `<li class="${esCorrecta ? 'text-green-700' : (marcado ? 'text-red-600' : '')}">` +
                `${marcado ? '✅ ' : ''}${op.text}${esCorrecta && !marcado ? ' (✔)' : ''}</li>`;
        });
        html += '</ul>';
        div.innerHTML = html;
        resumenRespuestasDiv.appendChild(div);
    });
}

function guardarHistorial() {
    const entry = {
        fecha: new Date().toISOString(),
        origen,
        materia: origen === 'materias' ? (materias[selectMateria.value]?.name || '') : '',
        archivo: origen === 'materias' ? selectArchivo.value : '(upload)',
        puntaje: Number(puntaje.toFixed(2)),
        max: puntajeMax,
        porcentaje: Number(((puntaje / puntajeMax) * 100).toFixed(1))
    };
    historial.unshift(entry);
    if (historial.length > 100) historial.pop();
    localStorage.setItem('historial_cuestionarios', JSON.stringify(historial));
    loadHistorialUI();
}

function loadHistorialUI() {
    historialDiv.innerHTML = '';
    if (!historial.length) { historialDiv.innerHTML = '<div class="text-gray-500">Sin registros</div>'; return; }
    historial.forEach(h => {
        const d = document.createElement('div');
        d.className = 'p-2 rounded border bg-white';
        d.innerHTML = `<div class="text-[10px] text-gray-500">${new Date(h.fecha).toLocaleString()}</div>
                       <div class="text-sm font-semibold">${h.origen === 'materias' ? (h.materia + ' — ' + h.archivo) : 'Archivos locales'}</div>
                       <div class="text-sm">${h.puntaje} / ${h.max} — ${h.porcentaje}%</div>`;
        historialDiv.appendChild(d);
    });
}

function guardarSesion() {
    const data = {
        origen,
        materias,
        preguntas: preguntas.map(q => ({
            texto: q.texto,
            correctas: q.correctas,
            incorrectas: q.incorrectas,
            opciones: q.opciones,
            seleccion: Array.from(q.seleccion),
            marcada: q.marcada
        })),
        ordenPreguntas,
        indice,
        puntaje,
        puntajeMax,
        infoBien: infoBien.textContent,
        infoMal: infoMal.textContent,
        modoEstudio,
        marcadas: Array.from(marcadas)
    };
    localStorage.setItem(ultimaSesionKey, JSON.stringify(data));
}

function limpiarSesion() { localStorage.removeItem(ultimaSesionKey); }

function intentarRetomar() {
    const raw = localStorage.getItem(ultimaSesionKey);
    if (!raw) return false;
    try {
        const data = JSON.parse(raw);
        origen = data.origen;
        materias = data.materias || [];
        preguntas = data.preguntas.map(p => ({
            ...p,
            seleccion: new Set(p.seleccion),
        }));
        ordenPreguntas = data.ordenPreguntas;
        indice = data.indice;
        puntaje = data.puntaje;
        puntajeMax = data.puntajeMax;
        infoBien.textContent = data.infoBien;
        infoMal.textContent = data.infoMal;
        modoEstudio = data.modoEstudio;
        marcadas = new Set(data.marcadas || []);
        totalSpan.textContent = puntajeMax;
        infoTotal.textContent = puntajeMax;
        puntajeAcumulado.textContent = puntaje.toFixed(2);
        chkModoEstudio.checked = modoEstudio;
        cantMarcadasSpan.textContent = marcadas.size;
        pantallaInicial.classList.add('hidden');
        resultadoDiv.classList.add('hidden');
        quizArea.classList.remove('hidden');
        renderPregunta(indice);
        return true;
    } catch (e) { console.error('No se pudo retomar', e); return false; }
}

// --- Eventos UI ---
selectOrigen?.addEventListener('change', () => {
    origen = selectOrigen.value;
    if (origen === 'materias') {
        grupoMateria.classList.remove('hidden');
        grupoArchivo.classList.remove('hidden');
        grupoUpload.classList.add('hidden');
        if (!materias.length) cargarListaMaterias();
    } else {
        grupoMateria.classList.add('hidden');
        grupoArchivo.classList.add('hidden');
        grupoUpload.classList.remove('hidden');
    }
});

async function cargarListaMaterias() {
    try { materias = await cargarMateriasJSON(); populateMaterias(); }
    catch (e) { alert('No se pudo cargar materias.json'); console.error(e); }
}

function populateMaterias() {
    selectMateria.innerHTML = '';
    materias.forEach((m,i) => { const opt=document.createElement('option'); opt.value=i; opt.textContent=m.name; selectMateria.appendChild(opt); });
    selectMateria.selectedIndex = 0;
    populateArchivos();
}
function populateArchivos() {
    selectArchivo.innerHTML='';
    const m = materias[selectMateria.value]; if (!m) return;
    m.files.forEach(f => { const o=document.createElement('option'); o.value=f; o.textContent=f; selectArchivo.appendChild(o); });
}
selectMateria?.addEventListener('change', populateArchivos);

btnSelectAllArchivos?.addEventListener('click', e => {
    e.preventDefault();
    for (const option of selectArchivo.options) option.selected = true;
});

btnCargar.addEventListener('click', async () => {
    if (origen === 'upload') {
        if (!inputArchivos.files.length) return alert('Selecciona al menos un archivo .txt');
        preguntas = [];
        for (const file of inputArchivos.files) {
            const text = await file.text();
            preguntas.push(...parsePreguntas(text));
        }
        prepararPreguntas();
        alert(`Preguntas cargadas: ${preguntas.length}`);
    } else {
        const materia = materias[selectMateria.value];
        const seleccionados = Array.from(selectArchivo.selectedOptions).map(o => o.value);
        if (!materia || !seleccionados.length) return alert('Seleccioná materia y al menos un archivo');
        try {
            preguntas = [];
            for (const archivo of seleccionados) {
                const path = `materias/${encodeURIComponent(materia.name)}/${encodeURIComponent(archivo)}`;
                const res = await fetch(path);
                if (!res.ok) { alert(`No se pudo cargar: ${archivo}`); continue; }
                const txt = await res.text();
                preguntas.push(...parsePreguntas(txt));
            }
            if (!preguntas.length) return alert('No se pudieron cargar preguntas');
            prepararPreguntas();
            alert('Preguntas cargadas: ' + preguntas.length);
        } catch (e) { alert('Error cargando archivos'); console.error(e); }
    }
});

btnEmpezar.addEventListener('click', () => {
    if (!preguntas.length) return alert('Primero cargá las preguntas');
    indice = 0; puntaje = 0; infoBien.textContent='0'; infoMal.textContent='0';
    pantallaInicial.classList.add('hidden');
    resultadoDiv.classList.add('hidden');
    quizArea.classList.remove('hidden');
    renderPregunta(indice);
    guardarSesion();
});

btnSiguiente.addEventListener('click', e => {
    e.preventDefault(); if (!preguntas.length) return;
    evaluarPregunta(indice);
    guardarSesion();
    // Si quedan marcadas sin ver y estamos yendo en modo "marcadas"? simple: avanzar normal.
    indice++;
    if (indice >= preguntas.length) terminar(); else renderPregunta(indice);
});

btnAnterior.addEventListener('click', e => { e.preventDefault(); if (indice===0) return; indice--; renderPregunta(indice); });

btnMarcar.addEventListener('click', e => {
    e.preventDefault();
    const realIdx = ordenPreguntas[indice];
    const q = preguntas[realIdx];
    q.marcada = !q.marcada;
    if (q.marcada) marcadas.add(realIdx); else marcadas.delete(realIdx);
    cantMarcadasSpan.textContent = marcadas.size;
    renderPregunta(indice);
    guardarSesion();
});

btnIrMarcadas.addEventListener('click', e => {
    e.preventDefault();
    if (!marcadas.size) return alert('No hay preguntas marcadas');
    // Ir a la primera marcada distinta de la actual
    for (const midx of marcadas) {
        const pos = ordenPreguntas.indexOf(midx);
        if (pos !== -1 && pos !== indice) { indice = pos; renderPregunta(indice); return; }
    }
    alert('Ya estás en una marcada');
});

chkModoEstudio.addEventListener('change', () => { modoEstudio = chkModoEstudio.checked; if (quizArea && !quizArea.classList.contains('hidden')) renderPregunta(indice); guardarSesion(); });
chkRetomar.addEventListener('change', () => { if (chkRetomar.checked) { if (!intentarRetomar()) alert('No hay sesión previa'); } });

btnReiniciar.addEventListener('click', () => {
    preguntas = []; ordenPreguntas=[]; indice=0; puntaje=0; infoBien.textContent='0'; infoMal.textContent='0'; infoTotal.textContent='0'; puntajeAcumulado.textContent='0'; pantallaInicial.classList.remove('hidden'); quizArea.classList.add('hidden'); resultadoDiv.classList.add('hidden'); marcadas.clear(); cantMarcadasSpan.textContent='0'; limpiarSesion(); });

btnExportar.addEventListener('click', () => {
    const lineas = [];
    lineas.push(`Resultado: ${puntaje.toFixed(2)} / ${puntajeMax} (${((puntaje/puntajeMax)*100).toFixed(1)}%)`);
    preguntas.forEach((q, idxReal) => {
        const num = ordenPreguntas.indexOf(idxReal)+1;
        lineas.push(`\n${num}. ${q.texto}`);
        q.opciones.forEach((op,i) => {
            const sel = q.seleccion.has(i) ? '[X]' : '[ ]';
            const cor = op.correct ? '(✔)' : '';
            lineas.push(`  ${sel} ${op.text} ${cor}`);
        });
    });
    const blob = new Blob([lineas.join('\n')], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'resumen_cuestionario.txt';
    a.click();
    URL.revokeObjectURL(a.href);
});

btnLimpiarHistorial.addEventListener('click', () => { if (confirm('¿Limpiar historial?')) { historial=[]; localStorage.removeItem('historial_cuestionarios'); loadHistorialUI(); } });

btnTogglePanel?.addEventListener('click', () => {
    if (panel.classList.contains('-translate-x-full')) {
        panel.classList.remove('-translate-x-full','opacity-0');
        panel.classList.add('translate-x-0','opacity-100');
        btnTogglePanel.setAttribute('aria-expanded','true');
    } else {
        panel.classList.add('-translate-x-full','opacity-0');
        panel.classList.remove('translate-x-0','opacity-100');
        btnTogglePanel.setAttribute('aria-expanded','false');
    }
});

// Cerrar panel al tocar fuera en móvil
window.addEventListener('click', e => {
    if (window.innerWidth >= 768) return; // solo móvil
    if (!panel.contains(e.target) && e.target !== btnTogglePanel) {
        if (!panel.classList.contains('-translate-x-full')) {
            panel.classList.add('-translate-x-full','opacity-0');
            panel.classList.remove('translate-x-0','opacity-100');
            btnTogglePanel.setAttribute('aria-expanded','false');
        }
    }
});

function init() {
    loadHistorialUI();
    if (chkRetomar.checked) intentarRetomar();
}

init();
